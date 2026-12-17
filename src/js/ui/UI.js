import { Garage } from "./Garage.js";
import { getGunConfig, getGunFinish, getActiveGunSkin } from "../weapons/guns/ScCsgoGunCatalog.js";
import { getKnifeFinishes, getKnifeFinish, getActiveKnifeSkin } from "../weapons/knives/scscgoknives/ScCsgoCatalog.js";
import { MAP_THEMES } from "../world/MapThemes.js";
import { REAL_CS_MAP_IDS, REAL_CS_SURF_IDS, REAL_CS_BHOP_IDS, REAL_CS_STAGE_COUNTS, getRealCsStageLabel } from "../world/RealCsMaps.js";
import { getMapPreviewUrl } from "./MapPreviews.js";
import { CHALLENGES, getModeRules, isCourse, seededRandom } from "../systems/Rules.js";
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
    .replace("Space", "ESPAÇO");
export class UI {
  constructor(g) {
    this.g = g;
    this.el = document.querySelector("#ui");
    this.h = document.querySelector("#hud");
    this.cheatEl = document.querySelector("#cheat-menu");
    this.options = {
      mode: "casual",
      difficulty: 2,
      bots: 6,
      score: 15,
      minutes: 15,
      modifier: "standard",
      challenge: "precision",
      map: "skybreak",
      useVote: false,
    };
    this.tab = "GRAPHICS";
    this.settingOrigin = "home";
    this.mapFilter = "all";
    this.activeScreen = "home";
    this.hudReady = false;
    this.lastHud = 0;
    document
      .querySelector("#import-file")
      .addEventListener("change", (e) => this.importFile(e));
  }
  get p() {
    return this.g.profile.data;
  }
  button(id, fn) {
    this.el.querySelector("#" + id)?.addEventListener("click", () => {
      this.g.audio.start();
      this.g.audio.play("ui");
      fn();
    });
  }
  shell(content, active = "", pageClass = "") {
    this.activeScreen = active || "home";
    this.voteToken = (this.voteToken || 0) + 1;
    this.garage?.dispose(); this.garage = null;
    this.el.hidden = false;
    this.h.hidden = true;
    this.el.className = pageClass;
    this.el.scrollTop = 0;
    document.querySelector("#shade").className = "menu-shade";
    const cloudCustom = this.g.profile.hasCustomUser();
    const cloudStatusText = cloudCustom
      ? (this.g.profile.cloudStatus === "offline" ? "LOCAL" : "NUVEM")
      : "ENTRAR";
    this.el.innerHTML = `<header class="zd-topbar zd-topbar-clean"><a class="brand" href="#" id="home"><span class="brand-mark">Z<i>//</i>D</span><small>ZERO DISTANCE</small></a><nav class="zd-nav">${[
      ["play", "JOGAR"],
      ["loadout", "ARSENAL"],
      ["stats", "CARREIRA"],
      ["settings", "OPÇÕES"],
    ]
      .map(
        ([id, title]) =>
          `<button data-nav="${id}" class="${active === id ? "active" : ""}">${title}</button>`,
      )
      .join(
        "",
      )}</nav><div class="topbar-right"><button type="button" class="profile-chip profile-chip-btn" id="open-user-modal" title="Salvar ou carregar progresso por nome de usuário em qualquer PC"><span class="dot ${cloudCustom ? "cloud-on" : ""}"></span><b>${esc(this.p.name)}</b><span class="rank-mini">${cloudStatusText} · ${esc(rank(this.p.mmr))}</span><span class="level">LV ${this.g.profile.level}</span></button></div></header>${content}`;
    this.button("home", () => this.home());
    this.button("open-user-modal", () => this.showUserModal());
    this.el.querySelectorAll("[data-nav]").forEach(
      (b) =>
        (b.onclick = () => {
          const id = b.dataset.nav;
          if (id === "play") this.play();
          if (id === "loadout") this.loadout();
          if (id === "stats") this.stats();
          if (id === "settings") {
            this.settingOrigin = "home";
            this.settings();
          }
        }),
    );
  }
  home() {
    const maps = Object.values(MAPS);
    this.shell(
      `<section class="home-clean-wrap">
        <div class="home-clean-left">
          <div class="eyebrow"><span></span> FPS TÁTICO &amp; MOVEMENT · ${maps.length} MAPAS</div>
          <h1>${esc(CONFIG.NAME.split(" ")[0])}<br><em>${esc(CONFIG.NAME.split(" ").slice(1).join(" "))}</em></h1>
          <p>6 fuzis e 22 facas originais do CS2 com skins reais, 12 arenas de combate e circuitos infinitos de Surf &amp; Bhop.</p>
          <div class="hero-actions">
            <button class="primary" id="deploy">JOGAR AGORA <span>↗</span></button>
            <button class="secondary" id="home-arsenal">ARSENAL &amp; SKINS</button>
          </div>
          <div class="home-quick-row">
            <button class="quick-pill" id="quick-surf"><small>MAPAS REAIS DO CS</small><strong>SURFING ↗</strong></button>
            <button class="quick-pill" id="quick-bhop"><small>MAPAS REAIS DO CS</small><strong>BUNNY HOP ↗</strong></button>
          </div>
        </div>
        <aside class="home-clean-map" id="home-map-card">
          <div class="home-map-banner" id="home-map-banner">
            <img class="home-map-preview-img" id="home-map-img" src="${getMapPreviewUrl(this.lastHomeMap || "skybreak")}" alt="Mapa em destaque">
            <span class="biome-badge" id="home-map-biome">ARENA</span>
            <div class="map-nav-btns"><button id="home-map-prev" aria-label="Mapa anterior">‹</button><button id="home-map-next" aria-label="Próximo mapa">›</button></div>
          </div>
          <div class="home-map-body">
            <small class="home-map-idx" id="home-map-index">MAPA 01 / 16</small>
            <h2 id="home-map-name">CARREGANDO</h2>
            <p id="home-map-description">Preparando arena…</p>
            <button class="primary full" id="play-this-map">JOGAR NESTE MAPA <span>↗</span></button>
          </div>
        </aside>
      </section>`,
      "",
      "no-scroll-screen",
    );
    this.button("deploy", () => this.play());
    this.button("home-arsenal", () => this.loadout("sniper"));
    this.button("quick-surf", () => { this.options.mode = "surf"; this.options.map = "surf_kitsune"; this.mapFilter = "surf_bhop"; this.options.useVote = false; this.play(); });
    this.button("quick-bhop", () => { this.options.mode = "bhop"; this.options.map = "bhop_badges"; this.mapFilter = "surf_bhop"; this.options.useVote = false; this.play(); });
    const token = this.voteToken, ids = maps.map(m => m.id);
    let cursor = Math.max(0, ids.indexOf(this.lastHomeMap || "skybreak"));
    const showMap = (idx, resetTimer = true) => {
      if (token !== this.voteToken || this.g.running || this.g._startingMatch) return;
      cursor = (idx + ids.length) % ids.length;
      const id = ids[cursor], meta = MAPS[id], th = MAP_THEMES[id] || {};
      this.lastHomeMap = id;
      this.g.setMenuPreview(id).catch(() => {});
      const img = this.el.querySelector("#home-map-img");
      if (img) { img.src = getMapPreviewUrl(id); img.alt = meta.name; }
      const put = (sel, value) => { const n = this.el.querySelector(sel); if (n) n.textContent = value; };
      put("#home-map-biome", th.badge || meta.subtitle);
      put("#home-map-index", `MAPA ${meta.index} / ${String(maps.length).padStart(2, "0")} · ${meta.subtitle}`);
      put("#home-map-name", meta.name);
      put("#home-map-description", meta.description);
      if (resetTimer) {
        clearTimeout(this.homeMapTimer);
        this.homeMapTimer = setTimeout(() => showMap(cursor + 1, true), 6500);
      }
    };
    this.button("home-map-prev", () => showMap(cursor - 1, true));
    this.button("home-map-next", () => showMap(cursor + 1, true));
    this.button("play-this-map", () => {
      const id = this.lastHomeMap || "skybreak";
      this.options.map = id;
      this.options.useVote = false;
      if (id.startsWith("surf")) { this.options.mode = "surf"; this.mapFilter = "surf_bhop"; }
      else if (id.startsWith("bhop")) { this.options.mode = "bhop"; this.mapFilter = "surf_bhop"; }
      else { this.mapFilter = "combat"; }
      this.play();
    });
    clearTimeout(this.homeMapTimer);
    showMap(cursor, true);
  }
  play() {
    if (this.options.mode !== "sandbox") this.options.bots = Math.max(1, this.options.bots);
    if (this.options.mode === "duel" && ![5, 9, 15, 25].includes(this.options.score)) this.options.score = 5;
    if (!this.options.minutes) this.options.minutes = 15;
    this.options.modifier = "standard";
    this.options.map = resolveMapId(this.options.map);
    const mode = this.options.mode;
    const voteActive = mode === "competitive";
    const selectedMap = MAPS[this.options.map];
    const selectedTheme = MAP_THEMES[this.options.map] || {};
    const allMaps = Object.values(MAPS);
    const surfBhopIds = new Set(REAL_CS_MAP_IDS);
    const activeFilter = this.mapFilter || (mode === "surf" || mode === "bhop" ? "surf_bhop" : "combat");
    const filteredMaps = activeFilter === "surf_bhop"
      ? allMaps.filter(m => surfBhopIds.has(m.id))
      : activeFilter === "combat"
        ? allMaps.filter(m => !surfBhopIds.has(m.id))
        : allMaps;
    this.g.setMenuPreview(this.options.map).catch(() => {});

    const isChill = mode === "surf" || mode === "bhop";
    const botDisabled = ["duel", "training", "movement", "surf", "bhop"].includes(mode);
    const showBots = !["movement", "training", "surf", "bhop", "duel"].includes(mode);
    const showScore = ["casual", "deathmatch", "duel", "competitive"].includes(mode);
    const showDifficulty = !["movement", "surf", "bhop"].includes(mode);

    const modeGroups = [
      ["Combate", ["casual", "deathmatch", "duel", "competitive"]],
      ["Relax & Movimento", ["surf", "bhop", "movement", "sandbox"]],
      ["Treino & Extra", ["training", "challenges", "survival", "hunt"]],
    ];

    const mapBrowser = `
      <div class="lobby-map-browser panel lobby-maps-clean">
        <div class="lobby-map-header-clean">
          <div class="map-filter-tabs">
            <button type="button" class="map-filter-btn ${activeFilter === "combat" ? "active" : ""}" data-map-filter="combat">COMBATE (12)</button>
            <button type="button" class="map-filter-btn ${activeFilter === "surf_bhop" ? "active" : ""}" data-map-filter="surf_bhop">SURF &amp; BHOP (${REAL_CS_MAP_IDS.length})</button>
            <button type="button" class="map-filter-btn ${activeFilter === "all" ? "active" : ""}" data-map-filter="all">TODOS (${allMaps.length})</button>
          </div>
          <span class="map-count-pill">${filteredMaps.length} MAPAS</span>
        </div>
        ${voteActive
          ? `<div class="map-vote-inline premium"><span>RANKED LOCAL</span><strong>VOTAÇÃO DE 4 MAPAS</strong><small>Ao iniciar, você e os bots votam na arena da partida.</small></div>`
          : `<div class="photo-map-grid ${activeFilter === "all" ? "grid-20" : activeFilter === "surf_bhop" ? "grid-8" : "grid-12"}">${filteredMaps.map(m => {
              const th = MAP_THEMES[m.id] || {};
              const active = m.id === this.options.map;
              return `<button type="button" data-select-map="${m.id}" class="photo-map-card ${active ? "selected" : ""}" style="--map-accent:${th.accent || "#71dace"}">
                <img class="map-photo" src="${getMapPreviewUrl(m.id)}" alt="${esc(m.name)}" loading="lazy">
                <span class="pmap-badge">${esc(th.badge || m.subtitle)}</span>
                <div class="pmap-info">
                  <strong>${esc(m.name)}</strong>
                </div>
              </button>`;
            }).join("")}</div>`
        }
      </div>`;

    const challengeBlock = mode === "challenges"
      ? `<label class="clean-field">DESAFIO<select id="challenge">${Object.entries(CHALLENGES).map(([id, c]) => `<option value="${id}" ${id === (this.options.challenge || "precision") ? "selected" : ""}>${c.name}</option>`).join("")}</select></label><p class="clean-note">${CHALLENGES[this.options.challenge || "precision"].description}</p>`
      : "";

    this.shell(
      `<section class="play-clean-wrap">
        ${mapBrowser}
        <aside class="panel launch-clean-card">
          <div class="launch-map-hero launch-hero-compact" style="--map-accent:${selectedTheme.accent || "#71dace"}">
            <img src="${getMapPreviewUrl(selectedMap.id)}" alt="${esc(selectedMap.name)}">
            <div class="launch-map-overlay">
              <small>${esc(selectedTheme.badge || selectedMap.subtitle)}</small>
              <h3>${esc(selectedMap.name)}</h3>
            </div>
          </div>

          <div class="launch-controls-clean">
            <label class="clean-field">MODO DE JOGO
              <select id="lobby-mode">
                ${modeGroups.map(([gLabel, ids]) => `<optgroup label="${gLabel}">${ids.map(id => `<option value="${id}" ${id === mode ? "selected" : ""}>${esc(MODES[id])}</option>`).join("")}</optgroup>`).join("")}
              </select>
            </label>

            ${isChill
              ? `<div class="chill-mode-box chill-compact">
                  <strong>MODO RELAX · SEM PRESSÃO</strong>
                  <p>${mode === "surf" ? "Deslize nas rampas 45° segurando A ou D e entre nos portais." : "Segure Espaço e faça curvas suaves com A/D e o mouse."}</p>
                  <span>APERTE <b>[R]</b> A QUALQUER MOMENTO PARA VOLTAR AO INÍCIO DA FASE</span>
                </div>`
              : `${(showDifficulty || showScore) ? `<div class="two">
                  ${showDifficulty ? `<label class="clean-field">BOTS<select id="difficulty" ${mode === "competitive" ? "disabled" : ""}>${DIFFICULTIES.map((d, i) => `<option value="${i}" ${i === this.options.difficulty ? "selected" : ""}>${d.name}</option>`).join("")}</select></label>` : ""}
                  ${showScore ? `<label class="clean-field">${mode === "duel" ? "ROUNDS" : "META"}<select id="score">${(mode === "duel" ? [5, 9, 15, 25] : [5, 9, 15, 25, 50]).map(n => `<option value="${n}" ${n === this.options.score ? "selected" : ""}>${n} ${mode === "duel" ? "ROUNDS" : "KILLS"}</option>`).join("")}</select></label>` : ""}
                </div>` : ""}
                ${showBots ? `<label class="clean-field">QUANTIDADE DE BOTS <output id="bot-count">${this.options.bots}</output><input id="bots" type="range" min="${mode === "sandbox" ? 0 : 1}" max="20" value="${this.options.bots}" ${botDisabled ? "disabled" : ""}></label>` : ""}
                ${challengeBlock}`
            }
          </div>

          <button class="primary full start-match-clean" id="start">${mode === "competitive" ? "BUSCAR PARTIDA RANKED" : "INICIAR PARTIDA"} <span>↗</span></button>
        </aside>
      </section>`,
      "play",
      "no-scroll-screen",
    );

    this.el.querySelectorAll("[data-map-filter]").forEach(b => b.onclick = () => {
      this.mapFilter = b.dataset.mapFilter;
      this.play();
    });
    const modeSelect = this.el.querySelector("#lobby-mode");
    if (modeSelect) modeSelect.onchange = e => {
      const nextMode = e.target.value;
      this.options.mode = nextMode;
      const surfMaps = REAL_CS_SURF_IDS, bhopMaps = REAL_CS_BHOP_IDS;
      if (nextMode === "surf") {
        this.mapFilter = "surf_bhop";
        if (!surfMaps.includes(this.options.map)) this.options.map = "surf_kitsune";
      } else if (nextMode === "bhop") {
        this.mapFilter = "surf_bhop";
        if (!bhopMaps.includes(this.options.map)) this.options.map = "bhop_badges";
      } else {
        if (this.mapFilter === "surf_bhop") this.mapFilter = "combat";
        if (surfMaps.includes(this.options.map) || bhopMaps.includes(this.options.map)) this.options.map = "skybreak";
      }
      this.play();
    };
    this.el.querySelectorAll("[data-select-map]").forEach(b => b.onclick = () => {
      const nextMap = resolveMapId(b.dataset.selectMap);
      this.options.map = nextMap;
      if (nextMap.startsWith("surf") && this.options.mode !== "surf" && this.options.mode !== "sandbox") this.options.mode = "surf";
      else if (nextMap.startsWith("bhop") && this.options.mode !== "bhop" && this.options.mode !== "sandbox") this.options.mode = "bhop";
      else if (!nextMap.startsWith("surf") && !nextMap.startsWith("bhop") && (this.options.mode === "surf" || this.options.mode === "bhop")) this.options.mode = "casual";
      this.play();
    });
    for (const id of ["difficulty", "bots", "score"]) {
      const node = this.el.querySelector("#" + id);
      if (!node) continue;
      node.oninput = node.onchange = e => {
        this.options[id] = Number(e.target.value);
        if (id === "bots") {
          const o = this.el.querySelector("#bot-count");
          if (o) o.textContent = e.target.value;
        }
      };
    }
    const challenge = this.el.querySelector("#challenge");
    if (challenge) challenge.onchange = e => { this.options.challenge = e.target.value; this.play(); };
    this.button("start", () => {
      const options = { ...this.options, weapon: this.p.weapon };
      if (voteActive) this.mapVote(options);
      else this.launchWithCourseCheck(options);
    });
  }
  refreshActiveScreen() {
    if (this.g.running || this.g._startingMatch) return;
    if (this.activeScreen === "play") this.play();
    else if (this.activeScreen === "loadout") this.loadout();
    else if (this.activeScreen === "stats") this.stats();
    else if (this.activeScreen === "settings") this.settings();
    else this.home();
  }
  showUserModal() {
    this.el.querySelector(".zd-modal-backdrop")?.remove();
    const modal = document.createElement("div");
    modal.className = "zd-modal-backdrop";
    modal.innerHTML = `
      <div class="zd-modal-card panel" role="dialog" aria-modal="true">
        <div class="eyebrow">SAVE GLOBAL · NUVEM POR USUÁRIO</div>
        <h3>SEU USUÁRIO<span class="accent">.</span></h3>
        <p>Digite seu nome de usuário para salvar e continuar seu progresso (fases do Surf/Bhop, skins, XP e patente) de qualquer PC, internet ou IP.</p>
        <label class="clean-field">NOME DE USUÁRIO
          <input id="cloud-user-input" type="text" maxlength="24" placeholder="Ex: ThiagoHV" value="${this.g.profile.hasCustomUser() ? esc(this.p.name) : ""}">
        </label>
        <small id="cloud-user-status" class="zd-modal-hint">${this.g.profile.hasCustomUser() ? `Conectado como <b>${esc(this.p.name)}</b>.` : "Sem usuário personalizado (usando apenas este navegador)."}</small>
        <div class="zd-modal-actions">
          <button type="button" class="primary" id="cloud-user-confirm">ENTRAR / SINCRONIZAR ↗</button>
          <button type="button" class="secondary" id="cloud-user-cancel">FECHAR</button>
        </div>
      </div>`;
    this.el.appendChild(modal);
    const input = modal.querySelector("#cloud-user-input");
    const status = modal.querySelector("#cloud-user-status");
    const btn = modal.querySelector("#cloud-user-confirm");
    input?.focus();
    const submit = async () => {
      const raw = (input?.value || "").trim().slice(0, 24);
      if (!raw || raw.toUpperCase() === "PLAYER") {
        status.textContent = "Digite um nome diferente de PLAYER para salvar na nuvem.";
        return;
      }
      btn.disabled = true;
      btn.textContent = "SINCRONIZANDO…";
      const res = await this.g.profile.switchUser(raw);
      this.g.applySettings();
      modal.remove();
      this.refreshActiveScreen();
      const msg =
        res.mode === "loaded_cloud"
          ? `Progresso de ${this.p.name} carregado da nuvem!`
          : res.mode === "created_cloud"
            ? `Usuário ${this.p.name} salvo na nuvem!`
            : `Usuário ${this.p.name} salvo neste navegador.`;
      this.g.toast(msg);
    };
    btn?.addEventListener("click", submit);
    input?.addEventListener("keydown", (e) => { if (e.key === "Enter") submit(); });
    modal.querySelector("#cloud-user-cancel")?.addEventListener("click", () => modal.remove());
    modal.addEventListener("click", (e) => { if (e.target === modal) modal.remove(); });
  }
  async launchWithCourseCheck(options) {
    const isSurfBhop =
      options.mode === "surf" ||
      options.mode === "bhop" ||
      REAL_CS_MAP_IDS.includes(options.map);
    if (!isSurfBhop) {
      this.g.start(options);
      return;
    }
    if (this.g.profile.hasCustomUser()) {
      await Promise.race([
        this.g.profile.syncFromCloud(this.p.name),
        new Promise((r) => setTimeout(r, 1200)),
      ]);
    }
    const saved = this.p.courseProgress?.[options.map];
    const totalStages = Math.max(
      REAL_CS_STAGE_COUNTS[options.map] || 0,
      saved?.totalStages || 0,
    );
    if (totalStages <= 1) {
      this.g.start(options);
      return;
    }
    const maxUnlocked = saved
      ? saved.completed
        ? totalStages - 1
        : Math.min(totalStages - 1, Math.max(saved.maxStage || 0, saved.stage || 0))
      : 0;
    const currentStage = saved
      ? Math.min(maxUnlocked, Math.max(0, saved.stage || 0))
      : 0;
    const unlockedCount = maxUnlocked + 1;
    const completed = !!saved?.completed;
    const mapName = MAPS[options.map]?.name || options.map;
    const stageButtons = Array.from({ length: totalStages }, (_, idx) => {
      const label = getRealCsStageLabel(options.map, idx);
      const unlocked = idx <= maxUnlocked;
      const isCurrent = !!saved && idx === currentStage && (currentStage > 0 || completed);
      const isPassed = unlocked && (completed || idx < maxUnlocked);
      if (!unlocked) {
        return `<button type="button" class="zd-level-btn locked" disabled aria-disabled="true" title="Passe as fases anteriores para desbloquear">
          <span class="zd-lvl-num">${esc(label)}</span>
          <span class="zd-lvl-state">🔒 BLOQ.</span>
        </button>`;
      }
      const stateText = isCurrent ? "ATUAL" : isPassed ? "✓ LIBERADA" : "JOGAR";
      return `<button type="button" class="zd-level-btn unlocked${isCurrent ? " current" : ""}${isPassed ? " passed" : ""}" data-level-idx="${idx}">
        <span class="zd-lvl-num">${esc(label)}</span>
        <span class="zd-lvl-state">${stateText}</span>
      </button>`;
    }).join("");

    const quickStage = currentStage > 0 ? currentStage : 0;
    const quickLabel = quickStage > 0
      ? `CONTINUAR · ${getRealCsStageLabel(options.map, quickStage)} ↗`
      : `JOGAR · ${getRealCsStageLabel(options.map, 0)} ↗`;

    this.el.querySelector(".zd-modal-backdrop")?.remove();
    const modal = document.createElement("div");
    modal.className = "zd-modal-backdrop";
    modal.innerHTML = `
      <div class="zd-modal-card zd-level-modal panel" role="dialog" aria-modal="true">
        <div class="eyebrow">SELETOR DE FASES · ${esc(this.p.name)}</div>
        <h3>${esc(mapName)}<span class="accent">.</span></h3>
        <div class="zd-level-summary">
          <span class="zd-level-pill${completed ? " done" : ""}">${completed ? "✓ MAPA CONCLUÍDO" : `${unlockedCount} / ${totalStages} FASES LIBERADAS`}</span>
          <span class="zd-level-hint">${completed ? "Todas as fases desbloqueadas permanentemente." : maxUnlocked === 0 ? "Passe cada fase para liberar a próxima." : "Escolha qualquer fase já desbloqueada."}</span>
        </div>
        <div class="zd-level-grid" role="list">${stageButtons}</div>
        <div class="zd-modal-actions">
          <button type="button" class="primary" style="flex:1" id="ls-quick">${esc(quickLabel)}</button>
          <button type="button" class="secondary" id="ls-cancel">VOLTAR</button>
        </div>
      </div>`;
    this.el.appendChild(modal);

    const closeModal = () => {
      window.removeEventListener("keydown", onKey);
      modal.remove();
    };
    const onKey = (e) => {
      if (e.key === "Escape") closeModal();
    };
    window.addEventListener("keydown", onKey);

    const launchStage = (idx) => {
      const safeIdx = Math.max(0, Math.min(maxUnlocked, idx | 0));
      closeModal();
      if (safeIdx > 0) {
        this.g.start({ ...options, resumeStage: { stage: safeIdx } });
      } else {
        this.g.start(options);
      }
    };

    modal.querySelectorAll("[data-level-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.levelIdx);
        if (!Number.isInteger(idx) || idx < 0 || idx > maxUnlocked) return;
        launchStage(idx);
      });
    });
    modal.querySelector("#ls-quick")?.addEventListener("click", () => launchStage(quickStage));
    modal.querySelector("#ls-cancel")?.addEventListener("click", closeModal);
    modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });
  }
  mapVote(options) {
    options={...options,map:resolveMapId(options.map)};
    if(!options.seed)options.seed=Math.floor(Math.random()*2147483646)+1;
    const all=Object.values(MAPS),rng=seededRandom((options.seed^0x5f3759df)>>>0||1),pool=[...all];
    for(let i=pool.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
    const maps=pool.slice(0,Math.min(4,pool.length));
    const botCount=options.mode==="duel"?1:Math.max(1,Math.min(BOT_VOTER_NAMES.length,options.bots||6));
    const tallies=Object.fromEntries(maps.map(m=>[m.id,0])),events=[];
    this.shell(`<section class="page map-vote-page"><div class="page-heading"><div><div class="eyebrow">LOBBY LOCAL / ${MODES[options.mode]}</div><h2>VOTAÇÃO DE MAPA<span class="accent">.</span></h2></div><div class="mode-summary"><small>POOL</small><b>4 / ${all.length}</b><span>MAPAS SORTEADOS</span></div></div><p class="map-vote-lead">Vote em uma das quatro arenas sorteadas. ${botCount} ${botCount===1?"bot vota":"bots votam"} como jogadores reais do lobby.</p><div class="map-vote-grid">${maps.map(m=>`<button class="map-vote-card" data-vote-map="${m.id}"><img class="vote-map-photo" src="${getMapPreviewUrl(m.id)}" alt="${esc(m.name)}"><small>${m.index} / ${m.subtitle}</small><strong>${m.name}</strong><p>${m.description}</p><div>${m.tags.map(t=>`<span>${t}</span>`).join("")}</div><b data-vote-count="${m.id}">0 VOTOS</b></button>`).join("")}</div><div class="panel map-vote-status"><div><small>VOTAÇÃO ENCERRA EM</small><strong id="map-vote-time">6.0s</strong></div><div id="map-vote-feed">AGUARDANDO VOTOS…</div></div></section>`,"play");
    const token=this.voteToken,endAt=performance.now()+Math.max(6000,1200+botCount*280);let playerVote=null,finished=false;
    const update=()=>{if(token!==this.voteToken)return;maps.forEach(m=>{const n=this.el.querySelector(`[data-vote-count="${m.id}"]`);if(n)n.textContent=`${tallies[m.id]} ${tallies[m.id]===1?"VOTO":"VOTOS"}`;});this.el.querySelectorAll("[data-vote-map]").forEach(b=>b.classList.toggle("selected",b.dataset.voteMap===playerVote));const feed=this.el.querySelector("#map-vote-feed");if(feed)feed.innerHTML=events.slice(-6).reverse().map(v=>`<span><b>${esc(v.name)}</b> → ${esc(MAPS[v.map].name)}</span>`).join("")||"AGUARDANDO VOTOS…";};
    this.el.querySelectorAll("[data-vote-map]").forEach(button=>button.onclick=()=>{if(finished)return;if(playerVote)tallies[playerVote]--;playerVote=button.dataset.voteMap;tallies[playerVote]++;events.push({name:this.p.name||"PLAYER",map:playerVote});update();});
    const botVotes=Array.from({length:botCount},(_,i)=>({name:BOT_VOTER_NAMES[i],map:maps[Math.floor(rng()*maps.length)].id}));
    botVotes.forEach((v,i)=>setTimeout(()=>{if(token!==this.voteToken||finished)return;tallies[v.map]++;events.push(v);update();},650+i*250));
    const ticker=setInterval(()=>{if(token!==this.voteToken||finished){clearInterval(ticker);return;}const left=Math.max(0,(endAt-performance.now())/1000),node=this.el.querySelector("#map-vote-time");if(node)node.textContent=left.toFixed(1)+"s";if(left<=0){finished=true;clearInterval(ticker);const best=Math.max(...Object.values(tallies)),tied=maps.filter(m=>tallies[m.id]===best),winner=(playerVote&&tied.some(m=>m.id===playerVote)?MAPS[playerVote]:tied[Math.floor(rng()*tied.length)]||maps[0]);options.map=winner.id;const title=this.el.querySelector(".map-vote-page h2");if(title)title.innerHTML=`${winner.name} VENCEU<span class="accent">.</span>`;const status=this.el.querySelector(".map-vote-status");if(status)status.classList.add("resolved");this.el.querySelectorAll("[data-vote-map]").forEach(b=>{b.disabled=true;b.classList.toggle("winner",b.dataset.voteMap===winner.id);});const timer=this.el.querySelector("#map-vote-time");if(timer)timer.textContent="AQUECIMENTO";setTimeout(()=>{if(token===this.voteToken)this.g.start(options);},900);}},100);
    update();
  }
  loadout(kind = this.garageKind || "sniper") {
    this.garageKind = kind;
    const knife = kind === "knife";
    const catalog = knife ? KNIVES : WEAPONS;
    const id = knife ? this.p.knife : this.p.weapon;
    const w = catalog[id];
    const gunCfg = !knife ? getGunConfig(id) : null;
    const activeGunSkinId = !knife ? getActiveGunSkin(this.p, id) : null;
    const gunFinish = !knife ? getGunFinish(id, activeGunSkinId) : null;
    const knifeFinishes = knife ? getKnifeFinishes(id) : null;
    const activeKnifeSkinId = knife ? getActiveKnifeSkin(this.p, id) : null;
    const knifeFinish = knife ? getKnifeFinish(id, activeKnifeSkinId) : null;
    const activeFinish = knife ? knifeFinish : gunFinish;
    const finishesMap = knife ? knifeFinishes : gunCfg.finishes;
    const activeFinishId = knife ? activeKnifeSkinId : activeGunSkinId;

    const statBars = knife
      ? [
          ["DANO", w.damage + " DMG", Math.min(100, (w.damage / 90) * 100)],
          ["VELOCIDADE", (1 / w.interval).toFixed(1) + " /s", Math.min(100, ((1 / w.interval) / 3.2) * 100)],
          ["ALCANCE", w.range.toFixed(2) + " m", Math.min(100, (w.range / 2.7) * 100)],
        ]
      : [
          ["DANO", w.damage + " DMG", Math.min(100, (w.damage / 195) * 100)],
          ["CADÊNCIA", Math.round(60 / w.interval) + " RPM", Math.min(100, (60 / w.interval / 160) * 100)],
          ["ZOOM", (90 / w.zoom).toFixed(1) + "×", Math.min(100, ((90 / w.zoom) / 5.8) * 100)],
        ];

    this.shell(
      `<section class="page garage-page garage-clean">
        <div class="garage-top-row">
          <div class="arsenal-tabs">
            <button id="garage-snipers" class="arsenal-tab ${!knife ? "active" : ""}"><span>FUZIS</span><b>6 MODELOS CS2</b></button>
            <button id="garage-knives" class="arsenal-tab ${knife ? "active" : ""}"><span>FACAS</span><b>22 MODELOS CS2</b></button>
          </div>
          ${knife ? `<input id="knife-search" class="knife-search-inline" type="search" placeholder="Buscar faca (ex: Karambit, Butterfly, Bayonet)…">` : `<span class="arsenal-hint-pill">SKINS 100% REAIS DO CS2 · SELETOR INDIVIDUAL</span>`}
        </div>

        <div class="arsenal-showcase">
          <div class="garage-stage">
            <canvas id="garage-view" aria-label="Prévia 3D interativa; arraste para girar"></canvas>
            <div class="garage-name">
              <span class="weapon-role-chip">${knife ? "FACA CS2 · SLOT [F]" : esc(gunCfg.shortModel + " · " + gunCfg.role)}</span>
              <h2>${esc(knife ? (w.displayName || w.name) : gunCfg.displayName)}</h2>
              <div class="active-finish-pill"><i id="active-finish-dot" style="background:${activeFinish.swatch}"></i><strong id="active-finish-label">${esc(activeFinish.name)}</strong></div>
            </div>
            <span class="garage-drag">⟳ ARRASTE PARA GIRAR</span>
          </div>

          <aside class="arsenal-specs panel">
            <div class="gun-finishes-block">
              <small>${knife ? `SKINS DA FACA (${Object.keys(finishesMap).length})` : `SKINS DO FUZIL (${Object.keys(finishesMap).length})`}</small>
              <div class="gun-finish-grid">
                ${Object.entries(finishesMap).map(([sk, f]) => `<button type="button" data-skin="${sk}" class="gun-finish-card ${sk === activeFinishId ? "selected" : ""}"><i style="background:${f.swatch}"></i><div><strong>${esc(f.name)}</strong><small>${sk === activeFinishId ? "EQUIPADA" : "USAR SKIN"}</small></div></button>`).join("")}
              </div>
            </div>
            <div class="stat-bars">
              ${statBars.map(([label, val, pct]) => `<div class="stat-bar-row"><div class="stat-bar-top"><small>${label}</small><b>${val}</b></div><div class="stat-bar-track"><i style="width:${pct.toFixed(0)}%"></i></div></div>`).join("")}
            </div>
            <button class="primary full" id="arsenal-go-play">JOGAR COM ESTE EQUIPAMENTO <span>↗</span></button>
          </aside>
        </div>

        <div class="garage-selector ${knife ? "knives-grid" : "guns-grid"}" id="arsenal-grid">
          ${Object.entries(catalog).map(([itemKey, item]) => {
            const gInfo = !knife ? getGunConfig(itemKey) : null;
            const title = knife ? (item.displayName || item.name) : gInfo.displayName;
            const skinCount = knife ? Object.keys(getKnifeFinishes(itemKey)).length : Object.keys(gInfo.finishes).length;
            const selected = itemKey === id;
            return `<button type="button" data-equipment="${itemKey}" data-search="${esc(title.toLowerCase())}" class="arsenal-card ${selected ? "selected" : ""}">
              <div class="acard-top"><small>${skinCount > 1 ? `${skinCount} SKINS` : "PADRÃO CS2"}</small>${selected ? `<em class="equipped-tag">EQUIPADO</em>` : ""}</div>
              <strong>${esc(title)}</strong>
              <div class="acard-meta"><span><b>${item.damage}</b> DMG</span><span>${knife ? item.range + "m" : item.mag + " BALAS"}</span></div>
            </button>`;
          }).join("")}
        </div>
      </section>`,
      "loadout"
    );

    this.button("garage-snipers", () => this.loadout("sniper"));
    this.button("garage-knives", () => this.loadout("knife"));
    this.button("arsenal-go-play", () => this.play());
    this.el.querySelectorAll("[data-equipment]").forEach((button) => {
      button.onclick = () => {
        if (knife) {
          this.p.knife = button.dataset.equipment;
        } else {
          this.p.weapon = button.dataset.equipment;
          this.p.skin = getActiveGunSkin(this.p, this.p.weapon);
        }
        this.g.profile.save();
        this.loadout(kind);
      };
    });
    this.garage = new Garage(this.g, this.el.querySelector("#garage-view"), knife);
    this.el.querySelectorAll("[data-skin]").forEach((button) => {
      button.onclick = () => {
        const sk = button.dataset.skin;
        if (knife) {
          this.p.knifeSkins ||= {};
          if (sk === "default") delete this.p.knifeSkins[id];
          else this.p.knifeSkins[id] = sk;
          this.g.profile.save();
          this.garage?.setKnifeSkin(sk);
          this.g.weapon?.knife?.setSkin?.(sk);
        } else {
          this.p.gunSkins ||= {};
          if (sk === "default") delete this.p.gunSkins[id];
          else this.p.gunSkins[id] = sk;
          this.p.skin = sk;
          this.g.profile.save();
          this.garage?.setGunSkin(sk);
          this.g.weapon?.setSkin?.(sk);
        }
        const f = knife ? getKnifeFinish(id, sk) : getGunFinish(id, sk);
        const dot = this.el.querySelector("#active-finish-dot");
        const lbl = this.el.querySelector("#active-finish-label");
        if (dot) dot.style.background = f.swatch;
        if (lbl) lbl.textContent = f.name;
        this.el.querySelectorAll("[data-skin]").forEach((b) => {
          const sel = b === button;
          b.classList.toggle("selected", sel);
          const sm = b.querySelector("small");
          if (sm) sm.textContent = sel ? "EQUIPADA" : "USAR SKIN";
        });
      };
    });
    const search = this.el.querySelector("#knife-search");
    if (search) {
      search.oninput = () => {
        const q = search.value.trim().toLowerCase();
        this.el.querySelectorAll("#arsenal-grid [data-equipment]").forEach((card) => {
          card.hidden = !!q && !card.dataset.search.includes(q);
        });
      };
    }
  }
  waveUpgrade() {
    const m=this.g.match;
    this.el.hidden=false;this.h.hidden=true;
    this.el.innerHTML=`<section class="pause"><div class="eyebrow">SOBREVIVÊNCIA / ONDA ${m.wave} CONCLUÍDA</div><h2>EVOLUA<span class="accent">.</span></h2><p>Escolha uma melhoria para esta partida. Vida e munição são restauradas.</p><button id="upgrade-damage" class="primary">+10% DANO · atual ${m.upgrades.damage.toFixed(1)}×</button><button id="upgrade-speed" class="secondary">+10% MOBILIDADE · atual ${m.upgrades.speed.toFixed(1)}×</button><button id="upgrade-reload" class="secondary">RECARGA 10% MAIS RÁPIDA</button><button id="wave-end" class="text-button">ENCERRAR EXPEDIÇÃO</button></section>`;
    ['damage','speed','reload'].forEach(kind=>this.button('upgrade-'+kind,()=>m.upgrade(kind)));
    this.button('wave-end',()=>m.finish());
  }
  rank() {
    const r = rank(this.p.mmr);
    this.shell(
      `<section class="page"><div class="eyebrow">COMPETITIVO CONTRA BOTS</div><h2>SEU PRÓXIMO PATAMAR<span class="accent">.</span></h2><div class="rank-layout"><div class="panel rank-main"><div class="rank-symbol">◇</div><small>RANK LOCAL</small><h2>${r}</h2><strong>${num(this.p.mmr)} <small>MMR</small></strong><progress max="400" value="${this.p.mmr % 400}"></progress><p>Melhor rating: ${num(this.p.highestMMR)} / ${rank(this.p.highestMMR)}</p><button class="primary" id="rank-play">FIND MATCH · LOCAL ↗</button></div><div><div class="rank-ladder">${["BRONZE", "SILVER", "GOLD", "PLATINUM", "DIAMOND", "MASTER", "ELITE", "APEX"].map((r, i) => `<div><span>◇ ${r}</span><b>${i * 400}+</b></div>`).join("")}</div><p class="hint">Rating armazenado somente neste navegador. Não é um ranking online seguro: o save pode ser editado. Bots se adaptam ao rating, sem precisão perfeita ou visão através de paredes.</p></div></div></section>`,
      "rank",
    );
    this.button("rank-play", () => {
      this.options.mode = "competitive";
      this.play();
    });
  }
  stats() {
    const s = this.p.stats;
    const r = rank(this.p.mmr);
    this.shell(
      `<section class="page career-clean">
        <div class="career-header-bar panel">
          <div class="career-rank-block">
            <span class="career-rank-icon">◇</span>
            <div>
              <small>PATENTE LOCAL · NÍVEL ${this.g.profile.level}</small>
              <h2>${esc(r)} <span>${num(this.p.mmr)} MMR</span></h2>
            </div>
          </div>
          <label class="career-name-edit">SEU CODINOME<input id="career-player-name" maxlength="24" value="${esc(this.p.name)}"></label>
          <button class="primary" id="career-ranked-play">JOGAR RANKED ↗</button>
        </div>
        <div class="stats-grid">${[
          ["PARTIDAS", s.matches],
          ["VITÓRIAS", s.wins],
          ["KILLS", s.kills],
          ["K/D", (s.kills / Math.max(1, s.deaths)).toFixed(2)],
          ["HEADSHOTS", s.headshots],
          ["PRECISÃO", (s.shots ? (s.hits / s.shots) * 100 : 0).toFixed(1) + "%"],
          ["MAIOR DISTÂNCIA", s.longestKill.toFixed(1) + "m"],
          ["TEMPO DE JOGO", Math.floor(s.playtime / 60) + " min"],
        ]
          .map(([l, v]) => `<div><small>${l}</small><b>${v}</b></div>`)
          .join("")}</div>
        <h3>ÚLTIMAS PARTIDAS</h3>
        <div class="table-wrap"><table><thead><tr><th>DATA</th><th>MODO</th><th>RESULTADO</th><th>K / D</th><th>PRECISÃO</th><th>HS</th><th>MMR</th></tr></thead><tbody>${this.p.history.map((h) => `<tr><td>${new Date(h.date).toLocaleDateString("pt-BR")}</td><td>${esc(MODES[h.mode] || h.mode)}</td><td class="accent">${h.result}</td><td>${h.kills} / ${h.deaths}</td><td>${h.accuracy.toFixed(1)}%</td><td>${h.headshots}</td><td>${h.before} → ${h.after}</td></tr>`).join("") || '<tr><td colspan="7">Sua primeira partida começa aqui.</td></tr>'}</tbody></table></div>
      </section>`,
      "stats",
    );
    const nameInput = this.el.querySelector("#career-player-name");
    if (nameInput) nameInput.onchange = async e => {
      const clean = e.target.value.trim().slice(0, 24) || "PLAYER";
      const res = await this.g.profile.switchUser(clean);
      this.g.applySettings();
      this.stats();
      if (res.mode === "loaded_cloud") this.g.toast(`Progresso de ${this.p.name} carregado da nuvem!`);
      else if (res.mode === "created_cloud") this.g.toast(`Usuário ${this.p.name} sincronizado na nuvem!`);
    };
    this.button("career-ranked-play", () => {
      this.options.mode = "competitive";
      this.play();
    });
  }
  settings(tab = this.tab) {
    this.tab = tab;
    const s = this.p.settings;
    const help={
      preset:"Perfil geral de qualidade e desempenho.",
      renderScale:"Resolução interna. Menor = mais FPS; maior = imagem mais nítida.",
      shadows:"Qualidade e custo das sombras dinâmicas.",
      textures:"Densidade dos detalhes visuais dos mapas.",
      effects:"Traçantes, cabos, impactos e detalhes animados.",
      particles:"Quantidade máxima de efeitos simultâneos.",
      drawDistance:"Distância máxima renderizada pelo jogo.",
      fov:"Campo de visão horizontal da câmera.",
      fpsCap:"Limite de quadros por segundo.",
      antialias:"Suaviza serrilhados usando supersampling.",
      showFPS:"Exibe FPS e tempo de quadro durante a partida.",
      cameraEffects:"Recoil visual e respostas de câmera.",
      debug:"Mostra colisores, nós e dados técnicos.",
      sensitivity:"Velocidade da câmera com o mouse.",
      adsSensitivity:"Multiplicador de sensibilidade durante a mira.",
      invertY:"Inverte o movimento vertical do mouse.",
      crosshair:"Exibe o retículo fora da mira.",
      hitmarker:"Confirma visualmente cada acerto.",
      damageIndicator:"Mostra a direção do dano recebido.",
      headBob:"Oscilação de câmera ao se mover.",
      autoReload:"Recarrega automaticamente ao esvaziar o pente.",
      crosshairSize:"Tamanho visual do retículo.",
      crosshairOpacity:"Transparência do retículo.",
      master:"Volume geral do jogo.",
      weapon:"Volume de disparos e armas.",
      effectsVolume:"Volume de impactos e habilidades.",
      environment:"Volume do ambiente.",
      ui:"Volume dos sons de interface.",
      reduceMotion:"Reduz movimentos e transições da câmera.",
      shake:"Intensidade do recoil e tremor visual.",
      reduceFlashes:"Reduz flashes de impacto e disparo.",
      highContrast:"Aumenta contraste da interface e dos elementos de combate.",
      colorblind:"Paleta alternativa para leitura dos inimigos.",
      uiScale:"Escala global da interface."
    };
    const labelBlock=(k,label)=>`<div class="setting-copy"><b>${label}</b><small>${help[k]||""}</small></div>`;
    const slider = (k, label, min, max, step) =>
      `<label class="setting setting-card">${labelBlock(k,label)}<span class="setting-control"><output>${s[k]}</output><input data-setting="${k}" type="range" min="${min}" max="${max}" step="${step}" value="${s[k]}"></span></label>`;
    const check = (k, label) =>
      `<label class="setting setting-card">${labelBlock(k,label)}<input data-setting="${k}" type="checkbox" ${s[k] ? "checked" : ""}></label>`;
    const select = (k, label, opts) =>
      `<label class="setting setting-card">${labelBlock(k,label)}<select data-setting="${k}">${opts.map((v) => `<option value="${v}" ${String(s[k]).toLowerCase() === String(v).toLowerCase() ? "selected" : ""}>${String(v).toUpperCase()}</option>`).join("")}</select></label>`;
    let content = "";
    if (tab === "GRAPHICS")
      content =
        select("preset", "Qualidade", ["LOW", "MEDIUM", "HIGH", "CUSTOM"]) +
        `<button id="auto" class="secondary">DETECTAR NESTE COMPUTADOR</button>` +
        slider("renderScale", "Escala de renderização", 0.4, 1.5, 0.05) +
        select("shadows", "Sombras", ["off", "low", "high"]) +
        select("textures", "Detalhes de superfície", [
          "low",
          "medium",
          "high",
        ]) +
        check("effects", "Efeitos de tiro e cabo dos bots") +
        slider("particles", "Limite de efeitos", 0, 64, 1) +
        slider("drawDistance", "Distância de visão", 80, 300, 10) +
        slider("fov", "Campo de visão", 65, 110, 1) +
        slider("fpsCap", "Limite de FPS", 30, 240, 10) +
        check("antialias", "Antialiasing por supersampling") +
        check("showFPS", "Monitor de desempenho") +
        check("cameraEffects", "Efeitos de câmera") +
        check("debug", "Debug: colisores, navegação e estados");
    if (tab === "GRAPHICS")
      content += `<div class="preset-actions"><button class="secondary" id="save-preset">SALVAR PRESET LOCAL</button><select id="load-preset"><option value="">CARREGAR PRESET</option>${this.p.presets.map((v, i) => `<option value="${i}">${esc(v.name)}</option>`).join("")}</select></div>`;
    if (tab === "CONTROLS")
      content =
        slider("sensitivity", "Sensibilidade", 0.1, 3, 0.05) +
        slider("adsSensitivity", "Sensibilidade ADS", 0.1, 2, 0.05) +
        check("invertY", "Inverter eixo Y") +
        `<div class="bind-grid">${Object.entries(this.p.keybinds)
          .map(
            ([a, k]) =>
              `<label>${{ forward: "Frente", back: "Trás", left: "Esquerda", right: "Direita", jump: "Pular", sprint: "Sprint", glide: "Glide / Agachar", grapple: "Grapple", dash: "Dash", reload: "Recarregar / Resetar Fase", quickSwap: "Troca rápida", inspect: "Inspecionar", photoMode: "Menu Cheat / Fly", scoreboard: "Placar", pause: "Pausar", fire: "Atirar", scope: "Mira" }[a] || a}<button data-bind="${a}" class="key">${key(k)}</button></label>`,
          )
          .join(
            "",
          )}</div><p class="hint">Clique e pressione a tecla ou botão do mouse. ESC cancela a captura. Teclas já usadas são trocadas entre ações. ESC sempre libera o mouse pelo navegador.</p>`;
    if (tab === "GAMEPLAY")
      content =
        check("crosshair", "Mostrar retículo") +
        check("hitmarker", "Mostrar hitmarker") +
        check("damageIndicator", "Indicador de dano") +
        check("headBob", "Oscilação ao caminhar") +
        check("autoReload", "Recarga automática") +
        slider("fov", "Campo de visão", 65, 110, 1) +
        slider("crosshairSize", "Tamanho do retículo", 2, 18, 1) +
        slider("crosshairOpacity", "Opacidade do retículo", 0.1, 1, 0.05) +
        `<label class="setting">Cor do retículo<input data-setting="crosshairColor" type="color" value="${s.crosshairColor}"></label>`;
    if (tab === "AUDIO")
      content =
        slider("master", "MASTER", 0, 1, 0.05) +
        slider("weapon", "WEAPON", 0, 1, 0.05) +
        slider("effectsVolume", "EFFECTS", 0, 1, 0.05) +
        slider("environment", "ENVIRONMENT", 0, 1, 0.05) +
        slider("ui", "UI", 0, 1, 0.05) +
        `<button id="sound-test" class="secondary">TESTAR ÁUDIO</button><p class="hint">Sons sintetizados localmente pela Web Audio API. Nenhum arquivo remoto.</p>`;
    if (tab === "ACCESSIBILITY")
      content =
        check("reduceMotion", "Reduzir movimento de câmera") +
        slider("shake", "Intensidade do recoil visual", 0, 1, 0.05) +
        check("reduceFlashes", "Reduzir flashes") +
        check("highContrast", "Alto contraste") +
        select("colorblind", "Cores dos oponentes", [
          "none",
          "protanopia",
          "deuteranopia",
          "tritanopia",
        ]) +
        slider("uiScale", "Escala da interface", 0.8, 1.4, 0.05) +
        `<button id="reticle-settings" class="secondary">PERSONALIZAR RETÍCULO</button>`;
    if (tab === "DATA")
      content = `<div class="data-actions"><button class="primary" id="export">EXPORTAR PROGRESSO ↓</button><button class="secondary" id="import">IMPORTAR PROGRESSO ↑</button><button class="secondary" id="reset-settings">RESTAURAR CONFIGURAÇÕES</button><button class="secondary" id="open-credits">CRÉDITOS & CONTROLES</button><button class="danger" id="delete-progress">APAGAR PROGRESSO</button></div><p class="hint">Save v${CONFIG.SAVE_VERSION} · localStorage.</p>`;
    const body = `<section class="page settings-page"><div class="page-heading"><div><div class="eyebrow">SYSTEM / PERSONALIZAÇÃO</div><h2>CONFIGURAÇÕES<span class="accent">.</span></h2></div><div class="settings-status"><span><small>PERFIL</small><b>${s.preset}</b></span><span><small>RENDER</small><b>${Math.round(s.renderScale*100)}%</b></span><span><small>FPS</small><b>${s.fpsCap}</b></span></div></div><div class="settings-layout"><aside class="settings-tabs"><div class="settings-nav-title">CATEGORIAS</div>${["GRAPHICS", "CONTROLS", "GAMEPLAY", "AUDIO", "ACCESSIBILITY", "DATA"].map((t) => `<button data-tab="${t}" class="${tab === t ? "active" : ""}"><span>${{GRAPHICS:"DISPLAY",CONTROLS:"INPUT",GAMEPLAY:"HUD",AUDIO:"SOUND",ACCESSIBILITY:"ACCESS",DATA:"SAVE"}[t]}</span>${t}</button>`).join("")}<button id="settings-back" class="back">← VOLTAR</button></aside><div class="panel settings-content"><div class="settings-content-head"><small>PAINEL ATUAL</small><strong>${tab}</strong><span>Alterações são salvas automaticamente neste navegador.</span></div><div class="settings-cards">${content}</div></div></div></section>`;
    if (this.settingOrigin === "pause") {
      this.el.hidden = false;
      this.el.innerHTML = body;
      this.h.hidden = true;
    } else this.shell(body, "settings");
    this.el
      .querySelectorAll("[data-tab]")
      .forEach((b) => (b.onclick = () => this.settings(b.dataset.tab)));
    this.el.querySelectorAll("[data-setting]").forEach(
      (e) =>
        (e.oninput = () => {
          const k = e.dataset.setting;
          const value =
            e.type === "checkbox"
              ? e.checked
              : e.type === "range"
                ? Number(e.value)
                : e.value;
          s[k] = value;
          if (e.type === "range") e.previousElementSibling.textContent = value;
          if (k === "preset" && value !== "CUSTOM") {
            Object.assign(s, PRESETS[value]);
            this.g.applySettings();
            this.g.profile.save();
            this.settings();
            return;
          }
          if (
            [
              "renderScale",
              "shadows",
              "textures",
              "effects",
              "particles",
              "drawDistance",
              "antialias",
            ].includes(k)
          )
            s.preset = "CUSTOM";
          this.g.profile.save();
          this.g.applySettings();
        }),
    );
    this.el.querySelectorAll("[data-bind]").forEach(
      (b) =>
        (b.onclick = () => {
          b.textContent = "PRESSIONE…";
          setTimeout(() => {
            this.g.input.capture = (code) => {
              if (code !== "Escape") {
                const a = b.dataset.bind,
                  old = this.p.keybinds[a],
                  other = Object.keys(this.p.keybinds).find(
                    (k) => this.p.keybinds[k] === code,
                  );
                this.p.keybinds[a] = code;
                if (other) this.p.keybinds[other] = old;
                this.g.profile.save();
              }
              this.g.input.clear();
              this.settings("CONTROLS");
            };
          }, 0);
        }),
    );
    this.button("save-preset", () => {
      const name = prompt("Nome do preset (até 24 caracteres):");
      if (!name?.trim()) return;
      const item = {
        name: name.trim().slice(0, 24),
        settings: { ...this.p.settings },
      };
      const index = this.p.presets.findIndex((v) => v.name === item.name);
      if (index >= 0) this.p.presets[index] = item;
      else {
        this.p.presets.unshift(item);
        this.p.presets = this.p.presets.slice(0, 5);
      }
      this.g.profile.save();
      this.settings();
      this.g.toast("Preset salvo neste navegador.");
    });
    const preset = this.el.querySelector("#load-preset");
    if (preset)
      preset.onchange = () => {
        if (preset.value === "") return;
        this.p.settings = { ...this.p.presets[+preset.value].settings };
        this.g.profile.save();
        this.g.applySettings();
        this.settings();
      };
    this.button("auto", () => {
      const q = this.g.benchmark();
      Object.assign(s, PRESETS[q], { preset: q });
      this.g.profile.save();
      this.g.applySettings();
      this.settings();
      this.g.toast(
        "Perfil " +
          q +
          " aplicado a partir das capacidades e do tempo de renderização local.",
      );
    });
    this.button("sound-test", () => this.g.audio.play("shot"));
    this.button("reticle-settings", () => this.settings("GAMEPLAY"));
    this.button("settings-back", () => {
      this.g.input.capture = null;
      this.settingOrigin === "pause" ? this.pause() : this.home();
    });
    this.button("export", () => {
      const url = URL.createObjectURL(
        new Blob([this.g.profile.export()], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "zero-distance-save.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.g.toast("Backup exportado.");
    });
    this.button("open-credits", () => this.credits());
    this.button("import", () => document.querySelector("#import-file").click());
    this.button("reset-settings", () => {
      if (confirm("Restaurar configurações e controles padrão?")) {
        this.p.settings = { ...DEFAULT_SETTINGS };
        this.p.keybinds = { ...DEFAULT_BINDS };
        this.g.profile.save();
        this.g.applySettings();
        this.settings();
      }
    });
    this.button("delete-progress", () => {
      if (
        confirm(
          "Apagar permanentemente todo o progresso local? Exporte um backup antes.",
        )
      ) {
        this.g.profile.data = freshProfile();
        this.g.profile.flush();
        this.g.applySettings();
        this.g.menu();
        this.g.toast("Progresso local apagado.");
      }
    });
  }
  async importFile(e) {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      if (f.size > 1000000) throw Error("Arquivo maior que 1 MB.");
      const data = validateSave(JSON.parse(await f.text()));
      if (
        confirm(
          "Substituir seu progresso por " +
            data.name +
            " / " +
            data.xp +
            " XP?",
        )
      ) {
        this.g.profile.import(data);
        this.g.applySettings();
        this.g.menu();
        this.g.toast("Progresso restaurado.");
      }
    } catch (err) {
      this.g.toast("Importação recusada: " + err.message);
    }
  }
  showCheatMenu() {
    if (!this.cheatEl) return;
    this.cheatEl.hidden = false;
    this.renderCheatMenu();
  }
  hideCheatMenu() {
    if (this.cheatEl) this.cheatEl.hidden = true;
  }
  renderCheatMenu() {
    if (!this.cheatEl || this.cheatEl.hidden) return;
    const g = this.g;
    const ch = g.cheats;
    const flyOn = !!g.player?.freeFly;
    const cleanOn = !!ch.cleanHud;
    const bindKey = key(g.profile?.data?.keybinds?.photoMode || "KeyM");
    this.cheatEl.innerHTML = `
      <div class="cheat-head">
        <span class="cheat-title">CHEAT MENU</span>
        <button type="button" class="cheat-close" data-cheat-close>FECHAR [${esc(bindKey)}]</button>
      </div>
      <div class="cheat-row">
        <span>Fly (Voar livre)</span>
        <button type="button" class="cheat-toggle ${flyOn ? "on" : ""}" data-cheat-fly>${flyOn ? "ON" : "OFF"}</button>
      </div>
      <div class="cheat-slider-group">
        <div class="cheat-slider-top"><span>Velocidade do Fly</span><span data-val-fly>${ch.flySpeed.toFixed(1)}x</span></div>
        <input type="range" min="0.5" max="4.0" step="0.1" value="${ch.flySpeed}" data-cheat-slider="flySpeed" />
      </div>
      <div class="cheat-slider-group">
        <div class="cheat-slider-top"><span>Velocidade do Player</span><span data-val-speed>${ch.speed.toFixed(1)}x</span></div>
        <input type="range" min="0.5" max="4.0" step="0.1" value="${ch.speed}" data-cheat-slider="speed" />
      </div>
      <div class="cheat-slider-group">
        <div class="cheat-slider-top"><span>Tamanho do Pulo</span><span data-val-jump>${ch.jump.toFixed(1)}x</span></div>
        <input type="range" min="0.5" max="3.0" step="0.1" value="${ch.jump}" data-cheat-slider="jump" />
      </div>
      <div class="cheat-slider-group">
        <div class="cheat-slider-top"><span>Gravidade</span><span data-val-gravity>${ch.gravity.toFixed(1)}x</span></div>
        <input type="range" min="0.2" max="2.0" step="0.1" value="${ch.gravity}" data-cheat-slider="gravity" />
      </div>
      <div class="cheat-row">
        <span>Tela Limpa (Sem HUD)</span>
        <button type="button" class="cheat-toggle ${cleanOn ? "on" : ""}" data-cheat-clean>${cleanOn ? "ON" : "OFF"}</button>
      </div>
      <div class="cheat-foot">
        <button type="button" class="cheat-reset" data-cheat-reset>Resetar Padrões</button>
      </div>
      <div class="cheat-hint">Pressione ${esc(bindKey)} ou clique no jogo para travar o mouse</div>
    `;
    this.cheatEl.querySelector("[data-cheat-close]")?.addEventListener("click", () => g.toggleCheatMenu(false));
    this.cheatEl.querySelector("[data-cheat-fly]")?.addEventListener("click", () => {
      g.setCheatFly(!g.player.freeFly);
      this.renderCheatMenu();
    });
    this.cheatEl.querySelector("[data-cheat-clean]")?.addEventListener("click", () => {
      g.setCheatCleanHud(!ch.cleanHud);
      this.renderCheatMenu();
    });
    this.cheatEl.querySelector("[data-cheat-reset]")?.addEventListener("click", () => {
      ch.speed = 1;
      ch.jump = 1;
      ch.flySpeed = 1;
      ch.gravity = 1;
      g.setCheatFly(false);
      g.setCheatCleanHud(false);
      this.renderCheatMenu();
    });
    this.cheatEl.querySelectorAll("[data-cheat-slider]").forEach((inp) => {
      inp.addEventListener("input", () => {
        const k = inp.dataset.cheatSlider;
        const val = parseFloat(inp.value) || 1;
        ch[k] = val;
        const lbl = this.cheatEl.querySelector(`[data-val-${k === "flySpeed" ? "fly" : k}]`);
        if (lbl) lbl.textContent = `${val.toFixed(1)}x`;
      });
    });
  }
  stopHomeTimers() {
    clearTimeout(this.homeMapTimer);
    this.homeMapTimer = null;
    this.voteToken = (this.voteToken || 0) + 1;
  }
  hide() {
    this.stopHomeTimers();
    this.lastHud = -Infinity;
    this.lastMedal = -Infinity;
    this.el.hidden = true;
    this.h.hidden = false;
    document.querySelector("#shade").className = "";
    this.hudReady = false;
  }
  pause(message = "") {
    this.el.hidden = false;
    this.h.hidden = true;
    document.querySelector("#shade").className = "pause-shade";
    this.el.innerHTML = `<section class="pause"><div class="eyebrow">SIMULAÇÃO PAUSADA</div><h2>RESPIRE<span class="accent">.</span></h2><p>${esc(message) || "Seu próximo tiro está esperando."}</p><button class="primary" id="continue">CONTINUAR ↗</button><button class="secondary" id="pause-settings">CONFIGURAÇÕES</button><button class="secondary" id="restart">REINICIAR PARTIDA</button><button class="secondary" id="finish">ENCERRAR E VER RESULTADO</button><button class="text-button" id="return">VOLTAR AO MENU</button>${!this.p.tutorial ? '<button class="secondary" id="skip-intro">DISPENSAR TUTORIAL</button>' : ""}${
      this.g.match.mode === "sandbox"
        ? `<div class="sandbox"><h3>JOGO LIVRE</h3><div class="two"><button class="secondary" id="add-bot">+ BOT</button><button class="secondary" id="remove-bot">− BOT</button></div><label>DIFICULDADE<select id="live-difficulty">${DIFFICULTIES.map((d, i) => `<option value="${i}" ${i === this.g.match.difficulty ? "selected" : ""}>${d.name}</option>`).join("")}</select></label><label>SNIPER<select id="live-weapon">${Object.entries(
            WEAPONS,
          )
            .map(
              ([id, w]) =>
                `<option value="${id}" ${id === this.p.weapon ? "selected" : ""}>${w.name}</option>`,
            )
            .join(
              "",
            )}</select></label><label>VIAJAR PARA<select id="teleport"><option value="">ESCOLHA A REGIÃO</option>${(this.g.world?.regions || []).map((r, i) => `<option value="${i}">${r[0]}</option>`).join("")}</select></label><button class="secondary" id="reset-player">RESETAR PERSONAGEM</button><p id="live-count">${this.g.bots.length} bots ativos</p></div>`
        : ""
    }</section>`;
    this.button("skip-intro", () => {
      this.p.tutorial = true;
      this.g.profile.save();
      this.pause("Tutorial dispensado.");
    });
    this.button("continue", () => this.g.resume());
    this.button("pause-settings", () => {
      this.settingOrigin = "pause";
      this.settings();
    });
    this.button("restart", () => {
      if (this.g.match.mode === "competitive") {
        if (!confirm("Reiniciar registra derrota e altera seu MMR. Continuar?"))
          return;
        this.g.match.finish(true);
      }
      this.g.start(this.g.match.options);
    });
    this.button("finish", () =>
      this.g.match.finish(this.g.match.mode === "competitive"),
    );
    this.button("return", () => {
      if (
        this.g.match.mode === "competitive" &&
        !confirm("Sair registra derrota e altera seu MMR. Continuar?")
      )
        return;
      this.g.match.finish(this.g.match.mode === "competitive");
      this.g.menu();
    });
    this.button("add-bot", () => {
      this.g.addBot();
      this.el.querySelector("#live-count").textContent =
        this.g.bots.length + " bots ativos";
    });
    this.button("remove-bot", () => {
      this.g.removeBot();
      this.el.querySelector("#live-count").textContent =
        this.g.bots.length + " bots ativos";
    });
    this.button("reset-player", () => {
      this.g.respawn(this.g.player);
      this.g.toast("Personagem restaurado.");
    });
    const d = this.el.querySelector("#live-difficulty");
    if (d)
      d.onchange = () => {
        this.g.match.difficulty = +d.value;
        this.g.bots.forEach((b) => (b.difficulty = +d.value));
      };
    const w = this.el.querySelector("#live-weapon");
    if (w)
      w.onchange = () => {
        this.p.weapon = w.value;
        this.g.weapon.reset();
        this.g.profile.save();
      };
    const tp = this.el.querySelector("#teleport");
    if (tp)
      tp.onchange = () => {
        if (tp.value === "") return;
        const r = this.g.world.regions[+tp.value];
        this.g.player.pos.set(r[1], r[2], r[3]);
        this.g.player.vel.set(0, 0, 0);
        this.g.toast(r[0]);
      };
  }
  result() {
    const g = this.g,
      r = g.result,
      s = g.match.stats;
    this.shell(
      `<section class="page result"><div class="eyebrow">${MODES[g.match.mode]} / ${g.world.meta.name} ${r.aborted ? " / ENCERRADA ANTES DO FIM" : ""}</div><h2 class="result-title">${r.result === "WIN" ? "VITÓRIA" : r.result === "LOSS" ? "DERROTA" : "SESSÃO CONCLUÍDA"}<span class="accent">.</span></h2><p>+ ${r.xp} XP <span class="muted">/ NÍVEL ${g.profile.level}</span></p><div class="stats-grid">${[
        ["KILLS", g.player.kills],
        ["DEATHS", g.player.deaths],
        ["K/D", (g.player.kills / Math.max(1, g.player.deaths)).toFixed(2)],
        ["HEADSHOTS", s.headshots],
        ["ACCURACY", r.accuracy.toFixed(1) + "%"],
        ["LONGEST KILL", s.longestKill.toFixed(1) + "m"],
        ["AIRSHOTS", s.airshots],
        ["NO SCOPES", s.noScopes],
      ]
        .map(([l, v]) => `<div><small>${l}</small><b>${v}</b></div>`)
        .join(
          "",
        )}</div><div class="panel result-coaching"><h3>PRÓXIMO PASSO</h3><p>${esc(r.tip||"")}</p><p>${r.previousAccuracy==null?"Primeira referência de precisão registrada.":`Precisão: ${(r.accuracy-r.previousAccuracy)>=0?"+":""}${(r.accuracy-r.previousAccuracy).toFixed(1)} pontos percentuais sobre suas últimas partidas.`}</p>${g.match.mode==="survival"?`<p>Você chegou à onda ${g.match.wave}.</p>`:""}</div>${g.match.mode === "competitive" ? `<div class="panel result-rating"><span>MMR ANTERIOR <b>${r.before}</b></span><strong>${r.delta >= 0 ? "+" : ""}${r.delta}</strong><span>NOVO MMR <b>${r.after}</b></span><h3>${rank(r.after)}</h3></div>` : ""}<div class="result-actions"><button class="primary" id="again">JOGAR NOVAMENTE ↗</button><button class="secondary" id="result-menu">VOLTAR AO MENU</button>${g.replay.best?'<button class="secondary" id="watch-replay">MELHOR JOGADA</button><button class="secondary" id="save-replay">SALVAR VÍDEO</button>':""}</div></section>`,
    );
    this.button("again", () => usesMapVote(g.match.mode) ? this.mapVote(g.match.options) : g.start(g.match.options));
    this.button("result-menu", () => g.menu());
    this.button("watch-replay",()=>g.replay.play());
    this.button("save-replay",()=>g.replay.play(true));
  }
  credits() {
    this.shell(
      `<section class="page credits"><div class="eyebrow">FEITO PARA JOGAR LOCALMENTE</div><h2>${esc(CONFIG.NAME)}</h2><p>FPS de sniper com movimento, bots e progressão local.<br>SKYBREAK é original. COMPOUND, FACILITY, HIGHLANDS, WAREHOUSE, ARENA PVP (Ruins), WASTELAND, OUTPOST e BADLANDS usam cenas geradas diretamente pelo código original do OpenFire. MERIDIAN STATION, HALCYON SPIRE e VESPER FOUNDRY usam as cenas oficiais exportadas da release IONFALL 0.9.7. Pickups incompatíveis não são exibidos como itens falsos.<br>Design e integração: OpenAI, sob direção do solicitante.</p><h3>TECNOLOGIA & LICENÇAS</h3><p>Three.js r170 — MIT, em vendor/THREE-LICENSE.txt.<br>three-mesh-bvh — MIT, em vendor/THREE-MESH-BVH-LICENSE.txt.<br>OpenFire — MIT, em vendor/OPENFIRE-LICENSE.txt; assets Kenney usados pelo projeto são CC0.<br>IONFALL 0.9.7 — MIT, em vendor/IONFALL-LICENSE.txt.<br>HTML, CSS, JavaScript, WebGL, Web Audio e localStorage. Sem conta ou telemetria.</p><h3>CONTROLES PADRÃO</h3><p>WASD · mover / SHIFT · correr / SPACE · pular / CTRL · glide<br>Segurar Q · lançar e puxar grapple; soltar · retrair / E · dash / R · recarregar<br>F · trocar faca/sniper / C · inspecionar<br>Mouse esquerdo · tiro/golpe / direito · mira / TAB · placar / ESC · pausa</p><p class="hint">Jogo desenvolvido para teclado e mouse. Ranking e saves são locais.</p></section>`,
    );
  }
  hud() {
    const g = this.g,
      p = g.player,
      s = this.p.settings,
      m = g.match;
    this.h.hidden = false;
    if (!this.hudReady) {
      this.h.innerHTML = `<div class="hud-top"><div><small><span id="hud-map"></span> / <span id="hud-mode"></span></small><b id="hud-score"></b></div><div class="timer" id="hud-time"></div><div id="perf"></div></div><div id="feed"></div><div id="scope"><div class="scope-h"></div><div class="scope-v"></div><div class="scope-dot"></div><div class="scope-ticks"></div><span id="scope-readout"></span><span class="scope-brand">ZD / PRECISION OPTICS</span></div><div id="crosshair"></div><div id="hitmarker">×</div><div id="grapple-indicator">◇</div><div id="damage-overlay"></div><div id="damage-direction"><i></i></div><div id="speed-lines"></div><div id="spawn-wash"></div><div id="damage-number"></div><div id="combat-status"></div><div id="muzzle"></div><div id="medal"></div><div id="hud-objective"></div><div id="phase-banner"></div><div id="flow-combo"></div><div id="rival-status"></div><div class="hud-bottom"><div class="health"><small>INTEGRIDADE</small><strong id="health"></strong><div class="hp-track"><i id="hp-bar"></i></div></div><div class="abilities"><div><kbd id="q-key"></kbd><span>GRAPPLE</span><b id="grapple-cd"></b></div><div><kbd id="e-key"></kbd><span>DASH</span><b id="dash-cd"></b></div><span id="movement-status"></span></div><div class="ammo"><small id="gun-name"></small><strong id="ammo"></strong><span id="reserve"></span><p id="reload"></p></div></div><div id="death-screen"><div class="death-frame"><span class="death-eyebrow">SIGNAL LOST / <span id="death-map"></span></span><div class="death-title">ELIMINADO<span>.</span></div><div class="death-rule"></div><div class="death-attacker"><span class="death-emblem">◇</span><div><small>ELIMINADO POR</small><h2 id="death-name"></h2><span id="death-weapon"></span></div></div><div class="death-details"><div><small>DISTÂNCIA</small><b id="death-distance"></b></div><div><small>IMPACTO</small><b id="death-zone"></b></div></div><p id="death-tip"></p><div class="respawn-label"><span id="death-state"></span><b id="respawn-count"></b></div><div class="respawn-track"><i id="respawn-progress"></i></div><small class="death-footer">REPOSICIONE. RESPIRE. ACERTE.</small></div></div><div id="scoreboard"></div><div id="tutorial"></div><div id="debug-info"></div>`;
      this.hudReady = true;
      this.nodes = {};
      this.h.querySelectorAll("[id]").forEach((n) => (this.nodes[n.id] = n));
    }
    const n = this.nodes;
    const text = (id, v) => {
      if (n[id].textContent !== String(v)) n[id].textContent = v;
    };
    n.scope.style.display = p.ads && !g.weapon.reloadLeft ? "block" : "none";
    n.scope.style.opacity = Math.min(1, g.weapon.adsBlend * 1.7);
    text(
      "scope-readout",
      getGunConfig(this.p.weapon).displayName +
        " / " +
        (s.fov / g.weapon.spec.zoom).toFixed(1) +
        "×",
    );
    const intensity = Math.min(
      1,
      Math.max(0, (Math.hypot(p.vel.x, p.vel.z) - 11) / 15),
    );
    n["speed-lines"].style.opacity =
      s.effects && !s.reduceMotion && p.alive ? intensity * 0.6 : 0;
    n["spawn-wash"].style.opacity =
      !s.reduceFlashes && p.alive
        ? Math.max(0, 0.45 - (g.time - p.spawnAt) * 1.5)
        : 0;
    n["damage-direction"].style.opacity =
      s.damageIndicator && g.time - g.hurtAt < 1 && p.alive
        ? Math.max(0, 1 - (g.time - g.hurtAt))
        : 0;
    n["damage-direction"].style.transform =
      `translate(-50%,-50%) rotate(${g.damageAngle || 0}rad)`;
    text(
      "damage-number",
      s.hitmarker && g.time - g.hitAt < 0.7 ? g.lastDamageNumber || "" : "",
    );
    n["damage-number"].style.opacity = Math.max(
      0,
      1 - (g.time - g.hitAt) / 0.7,
    );
    n["damage-number"].style.transform =
      `translate(-50%,${-Math.min(20, (g.time - g.hitAt) * 35)}px)`;
    text(
      "combat-status",
      !p.alive
        ? ""
        : p.spawnProtection > 0
          ? "PROTEÇÃO DE SPAWN"
          : p.hp < 100 && g.time - p.lastHurt > 6
            ? "REGENERANDO"
            : p.gliding
              ? "GLIDE ATIVO"
              : p.anchor
                ? "CABO CONECTADO"
                : "",
    );
    this.h.classList.toggle("is-dead", !p.alive);
    this.h.classList.toggle("zen-mode", m.mode === "surf" || m.mode === "bhop");
    this.h.classList.toggle(
      "low-health",
      p.hp < 30 && p.alive && !s.reduceFlashes,
    );
    this.h.classList.toggle("reduced-motion", s.reduceMotion);
    n.crosshair.style.display = s.crosshair && !p.ads ? "block" : "none";
    n.crosshair.style.width = n.crosshair.style.height =
      s.crosshairSize * 2 +
      Math.max(0, 1 - g.weapon.shotAge / 0.25) * 9 +
      Math.min(8, p.vel.length() * 0.15) +
      "px";
    n.crosshair.style.opacity = s.crosshairOpacity;
    n.hitmarker.style.opacity = s.hitmarker && g.time - g.hitAt < 0.18 ? 1 : 0;
    n.hitmarker.style.color = g.headHit ? "#dfff77" : "white";
    n["grapple-indicator"].style.opacity =
      g.grappleReady && !p.ads && !p.anchor ? 0.8 : 0;
    n["damage-overlay"].style.opacity =
      s.damageIndicator && !s.reduceFlashes
        ? Math.max(0, 1 - (g.time - g.hurtAt) * 2)
        : 0;
    n.muzzle.style.opacity = 0;
    text("health", Math.ceil(p.hp));
    n["hp-bar"].style.width = p.hp + "%";
    text("ammo", g.weapon.melee ? "∞" : g.weapon.ammo.toString().padStart(2, "0"));
    text("reserve", g.weapon.melee ? "CORPO A CORPO" : " / " + g.weapon.reserve);
    text(
      "gun-name",
      g.weapon.melee
        ? (g.weapon.knife.spec.displayName || g.weapon.knife.spec.name).toUpperCase()
        : getGunConfig(this.p.weapon).displayName
    );
    text(
      "reload",
      g.weapon.reloadLeft
        ? "RECARREGANDO " + g.weapon.reloadLeft.toFixed(1) + "s"
        : "",
    );
    text("q-key", key(this.p.keybinds.grapple));
    text("e-key", key(this.p.keybinds.dash));
    text(
      "grapple-cd",
      p.anchor
        ? "PUXANDO"
        : p.grappleState === "flying"
          ? "LANÇANDO"
          : p.grappleState === "retracting"
            ? "RETRAINDO"
            : p.grappleCD
              ? p.grappleCD.toFixed(1) + "s"
              : "SEGURE",
    );
    text(
      "dash-cd",
      p.dashCD ? p.dashCD.toFixed(1) + "s" : p.airDash ? "POUSE" : "PRONTO",
    );
    text(
      "movement-status",
      p.gliding
        ? "GLIDE"
        : p.anchor
          ? "GRAPPLE"
          : Math.hypot(p.vel.x, p.vel.z).toFixed(1) + " m/s",
    );
    text("hud-map", g.world.meta.name);
    text("hud-mode", MODES[m.mode]);
    text(
      "hud-score",
      m.mode === "duel"
        ? `${m.rounds[0]} : ${m.rounds[1]} · ROUND ${m.round}`
        : ["casual", "deathmatch", "competitive"].includes(m.mode)
          ? `${p.kills} / ${m.limit} KILLS · ${p.deaths} D`
          : `${p.kills} K / ${p.deaths} D`,
    );
    const sec = m.phase !== "playing" ? m.phaseLeft : m.mode === "hunt" ? m.huntLeft : m.mode === "challenges" ? Math.max(0,CHALLENGES[m.options.challenge].duration-m.time) : ["movement", "surf", "bhop", "survival"].includes(m.mode) ? m.time : Math.max(0,m.duration-m.time);
    const clock=Math.floor(sec/60).toString().padStart(2,"0")+":"+Math.floor(sec%60).toString().padStart(2,"0");
    n["hud-time"].classList.toggle("urgent", m.phase === "playing" && !["movement","surf","bhop","survival"].includes(m.mode) && sec <= 60);
    text("phase-banner",m.phase === "warmup" ? "AQUECIMENTO - "+clock : m.phase === "countdown" ? String(Math.max(1,Math.ceil(m.phaseLeft))) : "");
    n["phase-banner"].classList.toggle("countdown",m.phase === "countdown");
    text("flow-combo",g.flow.combo>=2&&g.time<g.flow.until?`FLOW ×${g.flow.combo} · ${g.flow.moves.map(a=>a.name.toUpperCase()).join(" → ")}`:"");
    text("rival-status",m.rival?`RIVAL: ${m.rival} · ${m.rivals.get(m.rival)} ABATES EM VOCÊ`:"");
    text("hud-time",clock);
    text("medal", g.time - g.medalAt < 2.3 ? g.medal : "");
    if (this.lastMedal !== g.medalAt) {
      this.lastMedal = g.medalAt;
      n.medal.classList.remove("medal-pop");
      if (g.time - g.medalAt < 0.1 && !s.reduceMotion) {
        void n.medal.offsetWidth;
        n.medal.classList.add("medal-pop");
      }
    }
    const rules = getModeRules(m?.mode);
    n["grapple-cd"].parentElement.style.setProperty(
      "--charge",
      `${100 * (1 - p.grappleCD / Math.max(0.1, rules.grappleCD))}%`,
    );
    n["dash-cd"].parentElement.style.setProperty(
      "--charge",
      `${100 * (1 - p.dashCD / Math.max(0.1, rules.dashCD))}%`,
    );
    text(
      "perf",
      s.showFPS
        ? `${g.fps.toFixed(0)} FPS / ${g.frameMs.toFixed(1)} ms / ${g.renderer.info.render.calls} calls / ${num(g.renderer.info.render.triangles)} tris`
        : "",
    );
    const nextCp = isCourse(m) ? g.world.checkpoints[m.checkpoint] : null;
    const cpDist = nextCp ? ` · ${nextCp.p.distanceTo(p.pos).toFixed(0)}m` : "";
    const stageInfo = g.world.stageZones?.[m.currentStage || 0];
    text(
      "hud-objective",
      stageInfo
        ? `FASE ${(m.currentStage || 0) + 1}/${g.world.stageZones.length} · ${stageInfo.name} · VOLTAS ${m.loops || 0} · ENTRE NO PORTAL NO FINAL`
        : isCourse(m)
          ? `PORTAL ${Math.min(6, m.checkpoint + 1)}/6 · ${nextCp?.label || "CONCLUÍDO"}${cpDist} · ${m.time.toFixed(2)}s`
          : m.mode === "training"
          ? `TIROS ${m.stats.shots} · ACERTOS ${m.stats.hits} · HS ${m.stats.headshots} · PRECISÃO ${(m.stats.shots ? (100 * m.stats.hits) / m.stats.shots : 0).toFixed(0)}% · SEQUÊNCIA ${m.stats.streak} · REAÇÃO ${m.stats.reactionCount ? (m.stats.reactionSum / m.stats.reactionCount).toFixed(2) : "—"}s`
          : m.mode === "deathmatch"
            ? "DEATHMATCH FRENÉTICO · +15 HP E +2 BALAS POR KILL · RESPAWN RÁPIDO"
            : m.mode === "sandbox"
              ? "JOGO LIVRE · GRAPPLE TURBO 38M · MUNIÇÃO E VIDA INFINITA"
              : "",
    );
    if (m.mode === "survival") text("hud-objective",`ONDA ${m.wave} · ${g.bots.filter(b=>b.alive).length} INIMIGOS · +22 HP/KILL · DANO ${m.upgrades.damage.toFixed(1)}×`);
    if (m.mode === "hunt") text("hud-objective",`CAÇADA · ${Math.ceil(m.huntLeft)}s RESTANTES · KILL +5s / HEADSHOT +4s / AÉREO +3s / FACA +6s`);
    if (m.mode === "challenges") text("hud-objective",`${CHALLENGES[m.options.challenge].name} · ${m.challengeProgress}/${CHALLENGES[m.options.challenge].goal} · ${CHALLENGES[m.options.challenge].description}`);
    if (g.time - this.lastHud > 0.15) {
      n.feed.innerHTML = g.feed
        .filter((f) => g.time - f.at < 5)
        .map((f) => `<div>${esc(f.text)}</div>`)
        .join("");
      if (g.input.held("scoreboard"))
        n.scoreboard.innerHTML = `<div class="panel"><h3>${g.world.meta.name} / PLACAR LOCAL</h3><table><thead><tr><th>PLAYER</th><th>KILLS</th><th>DEATHS</th><th>K/D</th><th>SCORE</th></tr></thead><tbody>${[
          ...g.actors,
        ]
          .sort((a, b) => b.kills - a.kills)
          .map(
            (a) =>
              `<tr class="${a.isPlayer ? "accent" : ""}"><td>${esc(a.name)}</td><td>${a.kills}</td><td>${a.deaths}</td><td>${(a.kills / Math.max(1, a.deaths)).toFixed(2)}</td><td>${a.kills * 100}</td></tr>`,
          )
          .join("")}</tbody></table></div>`;
      this.lastHud = g.time;
    }
    n.scoreboard.style.display = g.input.held("scoreboard") ? "grid" : "none";
    n["death-screen"].style.display = p.alive ? "none" : "grid";
    if (!p.alive) {
      const d = g.deathInfo;
      text("death-map", g.world.meta.name);
      text("death-name", d.killer);
      text("death-weapon", ["void","water","fall"].includes(d.zone) ? d.weapon : d.weapon + " / BOLT ACTION");
      text("death-distance", ["void","water","fall"].includes(d.zone) ? "—" : d.distance.toFixed(1) + " m");
      text(
        "death-zone",
        d.zone === "head"
          ? "HEADSHOT"
          : d.zone === "void"
            ? "VOID"
            : d.zone === "water"
              ? "MAR"
              : d.zone === "fall"
                ? "QUEDA"
                : "BODYSHOT",
      );
      text(
        "death-state",
        m.mode === "duel" ? "PRÓXIMA RODADA" : "RETORNO À ARENA",
      );
      text(
        "respawn-count",
        Math.max(0, m.mode === "duel" ? m.roundDelay : p.deathTimer).toFixed(
          1,
        ) + "s",
      );
      n["respawn-progress"].style.width =
        100 * (1 - Math.max(0, p.deathTimer) / Math.max(0.2, rules.respawn)) + "%";
      text(
        "death-tip",
        d.zone === "void"
          ? "Você saiu da arena. Procure uma rota de retorno antes da borda desaparecer."
          : d.zone === "water"
            ? "O oceano é limite letal. Use as pontes, pads e o grapple para retornar."
            : d.zone === "fall"
              ? "Use glide para controlar quedas dentro da arena."
              : d.distance > 30
                ? "Quebre a linha de visão antes de reposicionar."
                : "Combine dash e cobertura para negar o próximo tiro.",
      );
    }
    n.tutorial.style.display = this.p.tutorial ? "none" : "block";
    if (!this.p.tutorial)
      n.tutorial.innerHTML = `<b>DOMINE O IMPULSO · ESC PARA DISPENSAR NO PAUSE</b> ${["forward", "sprint", "jump", "glide", "grapple", "dash", "quickSwap", "inspect", "scope", "fire"].map((a) => `<span><kbd>${key(this.p.keybinds[a])}</kbd> ${a.toUpperCase()}</span>`).join("")}<button id="skip-tutorial">DISPENSAR NO MENU DE PAUSA</button>`;
    const skip = n.tutorial.querySelector("button");
    if (skip)
      skip.onclick = () => {
        this.p.tutorial = true;
        this.g.profile.save();
      };
    text(
      "debug-info",
      s.debug
        ? `POS ${p.pos
            .toArray()
            .map((v) => v.toFixed(1))
            .join(", ")} | VEL ${p.vel.length().toFixed(1)}
${g.bots.map((b) => b.name + ":" + b.state).join(" / ")}`
        : "",
    );
  }
}
