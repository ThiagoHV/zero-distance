import { resolveKnifeId, resolveKnifeFinishId, SC_KNIFE_IDS } from "../weapons/knives/scscgoknives/ScCsgoCatalog.js";
import { resolveGunFinishId } from "../weapons/guns/ScCsgoGunCatalog.js";
import { CONFIG, DEFAULT_SETTINGS, DEFAULT_BINDS, WEAPONS, KNIVES, resolveWeaponId } from "../config.js";
import { rank } from "../ranking/RankSystem.js";
import { MAP_IDS, resolveMapId } from "../world/MapCatalog.js";
export const SAVE_KEY = "zero-distance.v1";
const USERS_CACHE_KEY = "zero-distance.users.v1";

export function normalizeUserKey(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim().slice(0, 24);
  if (!trimmed) return "";
  const slug = trimmed
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_-]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!slug || slug === "player") return "";
  return slug;
}

export const freshProfile = () => ({
  saveVersion: CONFIG.SAVE_VERSION,
  name: "PLAYER",
  updatedAt: 0,
  settings: { ...DEFAULT_SETTINGS },
  keybinds: { ...DEFAULT_BINDS },
  weapon: "ak47",
  skin: "default",
  gunSkins: {},
  knife: "tactical",
  knifeSkins: {},
  mastery: {},
  ghost: null,
  ghosts: {},
  courseProgress: {},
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
  if (
    !x ||
    typeof x !== "object" ||
    Array.isArray(x) ||
    !Number.isInteger(x.saveVersion) ||
    x.saveVersion < 1 ||
    x.saveVersion > CONFIG.SAVE_VERSION
  )
    throw Error("Versão de save inválida ou incompatível.");
  const d = freshProfile();
  if (typeof x.name !== "string" || !x.name.trim() || x.name.length > 24)
    throw Error("Nome inválido.");
  d.name = x.name.trim();
  d.updatedAt = Number.isFinite(x.updatedAt) && x.updatedAt >= 0 ? x.updatedAt : 0;
  for (const k of ["xp", "mmr", "highestMMR"]) {
    if (!Number.isFinite(x[k]) || x[k] < 0 || x[k] > 1e9)
      throw Error("Progresso inválido: " + k);
    d[k] = x[k];
  }
  d.weapon = resolveWeaponId(x.weapon ?? "ak47");
  if (!Object.hasOwn(WEAPONS, d.weapon))
    throw Error("Equipamento inválido.");
  d.knife = resolveKnifeId(x.knife ?? "tactical");
  if (!Object.hasOwn(KNIVES, d.knife)) throw Error("Faca inválida.");
  const rawGunSkins = x.gunSkins && typeof x.gunSkins === "object" && !Array.isArray(x.gunSkins) ? x.gunSkins : {};
  for (const wid of Object.keys(WEAPONS)) {
    const candidate = rawGunSkins[wid] ?? (wid === d.weapon ? x.skin : undefined);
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
      const ghost = x.ghosts[id];
      if (ghost == null) continue;
      if (!Number.isFinite(ghost.time) || ghost.time <= 0 || !Array.isArray(ghost.frames) || ghost.frames.length > 6000) throw Error("Fantasma inválido.");
      let previous = -1;
      const frames = ghost.frames.map(frame => {
        if (!Array.isArray(frame) || frame.length !== 5 || frame.some(v => !Number.isFinite(v) || Math.abs(v) > 100000) || frame[0] <= previous) throw Error("Trajeto inválido.");
        previous = frame[0]; return [...frame];
      });
      d.ghosts[id] = { map: id, time: ghost.time, frames };
    }
  }
  if (d.ghost && !d.ghosts[d.ghost.map]) d.ghosts[d.ghost.map] = d.ghost;

  // Validate Surf/Bhop per-map level saver & persistent stage-unlock entries
  if (x.courseProgress && typeof x.courseProgress === "object" && !Array.isArray(x.courseProgress)) {
    for (const [rawMapId, cp] of Object.entries(x.courseProgress)) {
      const mapId = resolveMapId(rawMapId);
      if (!MAP_IDS.includes(mapId) || !cp || typeof cp !== "object") continue;
      const stage = Number.isInteger(cp.stage) && cp.stage >= 0 && cp.stage < 200 ? cp.stage : 0;
      const completed = !!cp.completed;
      const rawMax = Number.isInteger(cp.maxStage) && cp.maxStage >= 0 && cp.maxStage < 200 ? cp.maxStage : 0;
      const maxStage = Math.max(stage, rawMax);
      if (maxStage <= 0 && !completed) continue;
      const validDest =
        Array.isArray(cp.dest) &&
        cp.dest.length === 3 &&
        cp.dest.every((v) => Number.isFinite(v) && Math.abs(v) <= 10000);
      const totalStages =
        Number.isInteger(cp.totalStages) && cp.totalStages > 0 && cp.totalStages <= 200
          ? cp.totalStages
          : 0;
      d.courseProgress[mapId] = {
        stage,
        maxStage,
        completed,
        totalStages,
        label: typeof cp.label === "string" ? cp.label.slice(0, 40) : `FASE ${stage + 1}`,
        dest: validDest ? [cp.dest[0], cp.dest[1], cp.dest[2]] : [0, 0, 0],
        yaw: Number.isFinite(cp.yaw) ? cp.yaw : 0,
        updatedAt: Number.isFinite(cp.updatedAt) && cp.updatedAt >= 0 ? cp.updatedAt : 0,
      };
    }
  }

  d.skin = resolveGunFinishId(d.weapon, d.gunSkins[d.weapon] ?? x.skin);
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
  const legacySave = !Number.isFinite(x.saveVersion) || x.saveVersion < CONFIG.SAVE_VERSION;
  const used = new Set();
  for (const k of Object.keys(d.keybinds)) {
    let v = x.keybinds[k];
    if (k === "photoMode" && v === "KeyV" && legacySave && !used.has("KeyM") && !Object.values(x.keybinds).includes("KeyM")) {
      v = "KeyM";
    }
    if (k === "dash" && v === "KeyE" && x.keybinds.use == null) {
      v = "KeyC";
    }
    if (v == null && ["quickSwap", "inspect", "photoMode", "use", "drop", "buy", "grapple", "dash"].includes(k)) {
      v = [DEFAULT_BINDS[k], "KeyV", "KeyC", "KeyE", "KeyG", "KeyB", "KeyM", "KeyP", "KeyN", "KeyJ", "KeyK", "KeyL", "KeyH", "KeyF", "KeyQ"].find(
        code => !used.has(code) && !Object.values(x.keybinds).includes(code)
      );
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
    const fallback = id === "de_dust2" ? d.records.movement : 0;
    const v = x.records?.movementByMap?.[id] ?? fallback;
    if (!Number.isFinite(v) || v < 0) throw Error("Recorde de mapa inválido.");
    d.records.movementByMap[id] = v;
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
    this.cloudStatus = "local"; // 'local' | 'syncing' | 'synced' | 'offline'
    try {
      const raw = typeof localStorage !== "undefined" ? localStorage.getItem(SAVE_KEY) : null;
      this.data = raw ? validateSave(JSON.parse(raw)) : freshProfile();
    } catch {
      this.data = freshProfile();
      this.warning =
        "O save não pôde ser lido. Uma sessão nova foi iniciada; exporte seu progresso ao terminar.";
    }
    this.timer = 0;
    this.cloudTimer = 0;
  }

  hasCustomUser(name = this.data.name) {
    return !!normalizeUserKey(name);
  }

  _writeLocalUsersCache() {
    try {
      if (typeof localStorage === "undefined") return;
      const slug = normalizeUserKey(this.data.name);
      if (!slug) return;
      const map = JSON.parse(localStorage.getItem(USERS_CACHE_KEY) || "{}");
      map[slug] = this.data;
      localStorage.setItem(USERS_CACHE_KEY, JSON.stringify(map));
    } catch {}
  }

  _readLocalUserCache(name) {
    try {
      if (typeof localStorage === "undefined") return null;
      const slug = normalizeUserKey(name);
      if (!slug) return null;
      const map = JSON.parse(localStorage.getItem(USERS_CACHE_KEY) || "{}");
      return map[slug] ? validateSave(map[slug]) : null;
    } catch {
      return null;
    }
  }

  save({ cloud = true } = {}) {
    this.data.updatedAt = Date.now();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.flush({ cloud }), 250);
  }

  flush({ cloud = true } = {}) {
    clearTimeout(this.timer);
    this.data.updatedAt ||= Date.now();
    try {
      if (typeof localStorage !== "undefined") {
        localStorage.setItem(SAVE_KEY, JSON.stringify(this.data));
        this._writeLocalUsersCache();
      }
    } catch {
      this.warning =
        "Armazenamento indisponível. Exporte o progresso antes de sair.";
    }
    if (cloud && this.hasCustomUser()) {
      clearTimeout(this.cloudTimer);
      this.cloudTimer = setTimeout(() => {
        this.pushToCloud().catch(() => {});
      }, 450);
    }
  }

  async pushToCloud() {
    const slug = normalizeUserKey(this.data.name);
    if (!slug || typeof fetch !== "function") return false;
    this.cloudStatus = "syncing";
    try {
      const res = await fetch("/api/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user: this.data.name, profile: this.data }),
      });
      if (!res.ok) {
        this.cloudStatus = res.status === 404 || res.status === 503 ? "offline" : "local";
        return false;
      }
      const json = await res.json();
      if (Number.isFinite(json?.updatedAt)) {
        this.data.updatedAt = Math.max(this.data.updatedAt || 0, json.updatedAt);
      }
      this.cloudStatus = "synced";
      return true;
    } catch {
      this.cloudStatus = "offline";
      return false;
    }
  }

  async fetchCloudProfile(username, timeoutMs = 4500) {
    const slug = normalizeUserKey(username);
    if (!slug || typeof fetch !== "function") return { status: "default", profile: null };
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const tid = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : 0;
    try {
      const res = await fetch(`/api/profile?user=${encodeURIComponent(username.trim())}&_=${Date.now()}`, {
        method: "GET",
        cache: "no-store",
        signal: ctrl?.signal,
      });
      clearTimeout(tid);
      if (res.status === 404) return { status: "not_found", profile: null };
      if (!res.ok) return { status: "offline", profile: null };
      const json = await res.json();
      if (!json?.exists || !json.profile) return { status: "not_found", profile: null };
      return { status: "ok", profile: validateSave(json.profile) };
    } catch {
      clearTimeout(tid);
      return { status: "offline", profile: null };
    }
  }

  async syncFromCloud(username = this.data.name) {
    const slug = normalizeUserKey(username);
    if (!slug) {
      this.cloudStatus = "local";
      return { updated: false, status: "default" };
    }
    this.cloudStatus = "syncing";
    const remote = await this.fetchCloudProfile(username, 3500);
    if (remote.status === "offline") {
      this.cloudStatus = "offline";
      return { updated: false, status: "offline" };
    }
    if (remote.status === "not_found" || !remote.profile) {
      // Upload local profile to initialize cloud slot for this user
      await this.pushToCloud();
      return { updated: false, status: "created" };
    }
    const localTime = this.data.updatedAt || 0;
    const remoteTime = remote.profile.updatedAt || 0;
    if (remoteTime > localTime || (!this.hasProgress(this.data) && this.hasProgress(remote.profile))) {
      this.data = remote.profile;
      this.flush({ cloud: false });
      this.cloudStatus = "synced";
      return { updated: true, status: "loaded", profile: remote.profile };
    }
    this.cloudStatus = "synced";
    return { updated: false, status: "up_to_date" };
  }

  hasProgress(p = this.data) {
    return (
      (p.xp || 0) > 0 ||
      (p.stats?.matches || 0) > 0 ||
      Object.keys(p.courseProgress || {}).length > 0 ||
      Object.keys(p.gunSkins || {}).length > 0 ||
      Object.keys(p.knifeSkins || {}).length > 0
    );
  }

  async switchUser(newName) {
    const clean = String(newName || "").trim().slice(0, 24) || "PLAYER";
    const slug = normalizeUserKey(clean);
    if (!slug) {
      this.data.name = "PLAYER";
      this.cloudStatus = "local";
      this.flush({ cloud: false });
      return { mode: "local", profile: this.data };
    }
    const remote = await this.fetchCloudProfile(clean, 4500);
    if (remote.status === "ok" && remote.profile) {
      this.data = remote.profile;
      this.data.name = clean;
      this.cloudStatus = "synced";
      this.flush({ cloud: false });
      return { mode: "loaded_cloud", profile: this.data };
    }
    const localCached = this._readLocalUserCache(clean);
    if (localCached) {
      this.data = localCached;
      this.data.name = clean;
      this.flush({ cloud: true });
      return { mode: remote.status === "offline" ? "loaded_local" : "synced_local", profile: this.data };
    }
    // New custom username: keep current progress if renaming from default "PLAYER", or start fresh?
    // Keeping current unsynced "PLAYER" progress when first choosing a username is super helpful so players never lose progress!
    const wasDefault = !this.hasCustomUser(this.data.name);
    if (!wasDefault) {
      const prevSettings = { ...this.data.settings };
      const prevBinds = { ...this.data.keybinds };
      this.data = freshProfile();
      this.data.settings = prevSettings;
      this.data.keybinds = prevBinds;
    }
    this.data.name = clean;
    this.data.updatedAt = Date.now();
    this.flush({ cloud: false });
    const pushed = await this.pushToCloud();
    return { mode: pushed ? "created_cloud" : "created_local", profile: this.data };
  }

  setCourseProgress(mapId, entry) {
    if (!mapId || !entry) return;
    const stage = Math.max(0, entry.stage | 0);
    this.data.courseProgress ||= {};
    const prev = this.data.courseProgress[mapId];
    const prevMax = prev ? Math.max(prev.maxStage || 0, prev.stage || 0) : 0;
    const nextMax = Math.max(prevMax, entry.maxStage || 0, stage);
    const completed = !!(prev?.completed || entry.completed);
    if (nextMax <= 0 && !completed) return;
    const totalStages = Math.max(prev?.totalStages || 0, entry.totalStages || 0);
    const dest = Array.isArray(entry.dest) && entry.dest.length === 3
      ? [entry.dest[0], entry.dest[1], entry.dest[2]]
      : prev?.dest || [0, 0, 0];
    const now = Date.now();
    if (
      prev &&
      prev.stage === stage &&
      prevMax === nextMax &&
      !!prev.completed === completed &&
      (prev.totalStages || 0) === totalStages
    ) {
      return;
    }
    this.data.courseProgress[mapId] = {
      stage,
      maxStage: nextMax,
      completed,
      totalStages,
      label: String(entry.label || `FASE ${stage + 1}`).slice(0, 40),
      dest,
      yaw: Number.isFinite(entry.yaw) ? entry.yaw : (prev?.yaw ?? 0),
      updatedAt: now,
    };
    this.data.updatedAt = now;
    this.flush({ cloud: true });
  }

  markCourseCompleted(mapId, totalStages = 0) {
    if (!mapId) return;
    this.data.courseProgress ||= {};
    const prev = this.data.courseProgress[mapId];
    const maxIdx = Math.max(
      prev?.maxStage || 0,
      prev?.stage || 0,
      totalStages > 0 ? totalStages - 1 : 0,
    );
    const now = Date.now();
    this.data.courseProgress[mapId] = {
      stage: 0,
      maxStage: maxIdx,
      completed: true,
      totalStages: Math.max(prev?.totalStages || 0, totalStages || 0),
      label: "MAPA CONCLUÍDO",
      dest: prev?.dest || [0, 0, 0],
      yaw: prev?.yaw ?? 0,
      updatedAt: now,
    };
    this.data.updatedAt = now;
    this.flush({ cloud: true });
  }

  clearCourseProgress(mapId) {
    if (!this.data.courseProgress?.[mapId]) return;
    delete this.data.courseProgress[mapId];
    this.flush({ cloud: true });
  }

  import(raw) {
    const data = validateSave(raw);
    this.data = data;
    this.flush();
  }

  export() {
    this.flush({ cloud: false });
    return JSON.stringify(this.data, null, 2);
  }

  get level() {
    return 1 + Math.floor(Math.sqrt(this.data.xp / 180));
  }
}
