import { Garage } from "./Garage.js";
import { AgentShowcase } from "./AgentShowcase.js";
import { getGunConfig, getGunFinish, getActiveGunSkin, SC_GUN_CATALOG, SC_UTILITY_CATALOG } from "../weapons/guns/ScCsgoGunCatalog.js";
import { getKnifeFinishes, getKnifeFinish, getActiveKnifeSkin } from "../weapons/knives/scscgoknives/ScCsgoCatalog.js";
import { MAP_THEMES } from "../world/MapThemes.js";
import { REAL_CS_MAP_IDS, REAL_CS_SURF_IDS, REAL_CS_BHOP_IDS, REAL_CS_STAGE_COUNTS, getRealCsStageLabel } from "../world/RealCsMaps.js";
import { getMapPreviewUrl } from "./MapPreviews.js";
import { getModeRules, isCourse, isDefusal } from "../systems/Rules.js";
import { MAPS, DEFUSAL_MAP_IDS, resolveMapId } from "../world/MapCatalog.js";
import { BUY_MENU_CATEGORIES, canTeamBuy, getItemPrice, countTotalGrenades, countGrenadeType } from "../modes/Economy.js";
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
    this.buyEl = document.querySelector("#buy-menu");
    this.cheatEl = document.querySelector("#cheat-menu");
    this.buyMenuOpen = false;
    this.radarImg = null;
    this.radarLowerImg = null;
    this.radarMapUrl = "";
    this.options = {
      mode: "competitive",
      difficulty: 2,
      team: "t",
      bots: 9,
      score: 13,
      minutes: 40,
      modifier: "standard",
      map: "de_dust2",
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
    this.agentShowcase?.dispose(); this.agentShowcase = null;
    this.el.hidden = false;
    this.h.hidden = true;
    this.el.className = pageClass;
    this.el.scrollTop = 0;
    document.querySelector("#shade").className = active === "" ? "menu-shade-cs2" : "menu-shade";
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
    const bgId = DEFUSAL_MAP_IDS.includes(this.lastHomeMap)
      ? this.lastHomeMap
      : (DEFUSAL_MAP_IDS.includes(this.options.map) ? this.options.map : "de_dust2");
    this.lastHomeMap = bgId;
    if (!this.options.mode || this.options.mode === "surf" || this.options.mode === "bhop") {
      this.options.mode = "competitive";
      this.options.map = bgId;
    } else if (isDefusal(this.options.mode) && !DEFUSAL_MAP_IDS.includes(this.options.map)) {
      this.options.map = bgId;
    }
    const agentTeam = this.menuAgentTeam || (this.options.team === "ct" ? "ct" : "t");
    this.menuAgentTeam = agentTeam;
    const agentPose = this.menuAgentPose === "knife" ? "knife" : "gun";
    this.menuAgentPose = agentPose;

    const wepId = this.p.weapon;
    const wepCfg = getGunConfig(wepId);
    const gunFinish = getGunFinish(wepId, getActiveGunSkin(this.p, wepId));
    const knifeId = this.p.knife;
    const knifeObj = KNIVES[knifeId] || Object.values(KNIVES)[0];
    const knifeFinish = getKnifeFinish(knifeId, getActiveKnifeSkin(this.p, knifeId));

    const s = this.p.stats;
    const kd = (s.kills / Math.max(1, s.deaths)).toFixed(2);
    const hsPct = s.kills ? Math.round((s.headshots / s.kills) * 100) : 0;
    const winPct = s.matches ? Math.round((s.wins / s.matches) * 100) : 0;
    const meta = MAPS[bgId] || MAPS.de_dust2;
    const modeNameMap = {
      competitive: "COMPETITIVO 5v5 · MR12",
      casual: "CASUAL 5v5 · ECONOMIA LEVE",
      deathmatch: "DEATHMATCH · MATA-MATA",
    };
    const squadBots = agentTeam === "ct"
      ? ["BOT Fall", "BOT Coldz", "BOT Fer", "BOT Kscerato"]
      : ["BOT s1mple", "BOT ZywOo", "BOT NiKo", "BOT m0NESY"];

    this.shell(
      `<section class="cs2-home-screen">
        <div class="cs2-home-layout">
          <aside class="cs2-left-col">
            <div class="cs2-panel cs2-scenery-panel">
              <div class="cs2-panel-head">
                <small>CENÁRIO ATIVO · 3D</small>
                <b id="cs2-bg-name">${esc(meta.name)}</b>
              </div>
              <div class="cs2-bg-pills">
                ${DEFUSAL_MAP_IDS.map((id) => `<button type="button" data-bg-map="${id}" class="cs2-bg-pill ${id === bgId ? "active" : ""}">${esc(MAPS[id].name)}</button>`).join("")}
              </div>
              <small class="cs2-scenery-tag" id="cs2-bg-tag">${esc(meta.biome || "PLANT BOMB")} · ${esc(meta.tag || "Bombsites A & B")}</small>
            </div>

            <div class="cs2-panel cs2-loadout-mini">
              <div class="cs2-panel-head">
                <small>SEU INVENTÁRIO EQUIPADO</small>
                <span>CS2 SKINS</span>
              </div>
              <div class="cs2-equipped-row">
                <i class="cs2-swatch" style="background:${gunFinish.swatch}"></i>
                <div><small>ARMA PRINCIPAL</small><strong>${esc(wepCfg.displayName)}</strong><span>${esc(gunFinish.name)}</span></div>
              </div>
              <div class="cs2-equipped-row">
                <i class="cs2-swatch" style="background:${knifeFinish.swatch}"></i>
                <div><small>FACA EQUIPADA</small><strong>${esc(knifeObj.displayName || knifeObj.name)}</strong><span>${esc(knifeFinish.name)}</span></div>
              </div>
              <button type="button" class="cs2-btn-ghost full" id="home-arsenal">ABRIR ARSENAL &amp; SKINS ↗</button>
            </div>

            <div class="cs2-panel cs2-modes-panel">
              <div class="cs2-panel-head">
                <small>MODO DE JOGO</small>
                <span>SELEÇÃO RÁPIDA</span>
              </div>
              <div class="cs2-mode-pills">
                ${[
                  ["competitive", "5v5 COMP"],
                  ["casual", "CASUAL 5v5"],
                  ["deathmatch", "DEATHMATCH"],
                ].map(([mId, lbl]) => `<button type="button" data-quick-mode="${mId}" class="cs2-mode-pill ${this.options.mode === mId ? "active" : ""}">${lbl}</button>`).join("")}
              </div>
              <div class="cs2-course-row">
                <button type="button" class="cs2-course-btn" id="quick-surf"><small>10 MAPAS CS</small><strong>SURFING ↗</strong></button>
                <button type="button" class="cs2-course-btn" id="quick-bhop"><small>6 MAPAS CS</small><strong>BUNNY HOP ↗</strong></button>
              </div>
            </div>
          </aside>

          <div class="cs2-center-stage">
            <canvas id="cs2-agent-view" aria-label="Operador 3D do CS2 no menu; arraste para girar"></canvas>
            <div class="cs2-agent-hud">
              <div class="cs2-agent-toggle-group" role="group" aria-label="Lado do Operador">
                <button type="button" data-agent-team="ct" class="cs2-agent-pill ct ${agentTeam === "ct" ? "active" : ""}">CT</button>
                <button type="button" data-agent-team="t" class="cs2-agent-pill t ${agentTeam === "t" ? "active" : ""}">TR</button>
              </div>
              <div class="cs2-agent-toggle-group" role="group" aria-label="Item em mãos">
                <button type="button" data-agent-pose="gun" class="cs2-agent-pill ${agentPose === "gun" ? "active" : ""}">ARMA</button>
                <button type="button" data-agent-pose="knife" class="cs2-agent-pill ${agentPose === "knife" ? "active" : ""}">FACA</button>
              </div>
              <span class="cs2-drag-hint">⟳ ARRASTE</span>
            </div>
          </div>

          <aside class="cs2-right-col">
            <div class="cs2-panel cs2-rank-card">
              <div class="cs2-rank-top">
                <div class="cs2-rank-crest">◇</div>
                <div>
                  <small>PATENTE · LV ${this.g.profile.level}</small>
                  <strong>${esc(rank(this.p.mmr))}</strong>
                  <span>${num(this.p.mmr)} MMR</span>
                </div>
              </div>
              <div class="cs2-mini-stats">
                <div><small>K/D</small><b>${kd}</b></div>
                <div><small>% HS</small><b>${hsPct}%</b></div>
                <div><small>VITÓRIAS</small><b>${winPct}%</b></div>
              </div>
            </div>

            <div class="cs2-panel cs2-squad-card">
              <div class="cs2-panel-head">
                <small id="cs2-squad-side">${agentTeam === "ct" ? "TIME CT · DEFESA" : "TIME TR · ATAQUE"}</small>
                <span class="cs2-ready-pill">5 / 5 PRONTO</span>
              </div>
              <div class="cs2-squad-list" id="cs2-squad-list">
                <div class="cs2-squad-member you ${agentTeam}">
                  <span class="cs2-avatar">${esc(this.p.name.slice(0, 2).toUpperCase())}</span>
                  <div><strong>${esc(this.p.name)}</strong><small>VOCÊ · LÍDER</small></div>
                  <em class="cs2-status-dot"></em>
                </div>
                ${squadBots.map((b) => `<div class="cs2-squad-member ${agentTeam}">
                  <span class="cs2-avatar">${b.slice(4, 6).toUpperCase()}</span>
                  <div><strong>${b}</strong><small>ALIADO BOT</small></div>
                  <em class="cs2-status-dot"></em>
                </div>`).join("")}
              </div>
            </div>

            <div class="cs2-launch-box">
              <button type="button" class="cs2-play-cta" id="deploy">
                <span class="cs2-play-main">JOGAR <small id="cs2-cta-map">${esc(meta.name)}</small></span>
                <span class="cs2-play-sub" id="cs2-cta-mode">${modeNameMap[this.options.mode] || "COMPETITIVO 5v5 · MR12"}</span>
                <span class="cs2-play-arrow">▶</span>
              </button>
              <button type="button" class="cs2-more-maps-btn" id="open-play-lobby">TODOS OS MAPAS &amp; CONFIGURAÇÕES DE SALA ⚙</button>
            </div>
          </aside>
        </div>
      </section>`,
      "",
      "no-scroll-screen cs2-home-page",
    );

    const agentCanvas = this.el.querySelector("#cs2-agent-view");
    if (agentCanvas) {
      this.agentShowcase = new AgentShowcase(this.g, agentCanvas, {
        team: agentTeam,
        pose: agentPose,
      });
    }

    const updateSquadUi = (side) => {
      const sideLabel = this.el.querySelector("#cs2-squad-side");
      if (sideLabel) sideLabel.textContent = side === "ct" ? "TIME CT · DEFESA" : "TIME TR · ATAQUE";
      const list = this.el.querySelector("#cs2-squad-list");
      const names = side === "ct"
        ? ["BOT Fall", "BOT Coldz", "BOT Fer", "BOT Kscerato"]
        : ["BOT s1mple", "BOT ZywOo", "BOT NiKo", "BOT m0NESY"];
      if (list) {
        list.innerHTML = `<div class="cs2-squad-member you ${side}">
          <span class="cs2-avatar">${esc(this.p.name.slice(0, 2).toUpperCase())}</span>
          <div><strong>${esc(this.p.name)}</strong><small>VOCÊ · LÍDER</small></div>
          <em class="cs2-status-dot"></em>
        </div>` + names.map((b) => `<div class="cs2-squad-member ${side}">
          <span class="cs2-avatar">${b.slice(4, 6).toUpperCase()}</span>
          <div><strong>${b}</strong><small>ALIADO BOT</small></div>
          <em class="cs2-status-dot"></em>
        </div>`).join("");
      }
    };

    const setBackdropMap = (id) => {
      if (!MAPS[id]) return;
      this.lastHomeMap = id;
      this.options.map = id;
      this.g.setMenuPreview(id).catch(() => {});
      const m = MAPS[id];
      const n = this.el.querySelector("#cs2-bg-name");
      const t = this.el.querySelector("#cs2-bg-tag");
      const c = this.el.querySelector("#cs2-cta-map");
      if (n) n.textContent = m.name;
      if (t) t.textContent = `${m.biome || "PLANT BOMB"} · ${m.tag || "Bombsites A & B"}`;
      if (c) c.textContent = m.name;
      this.el.querySelectorAll("[data-bg-map]").forEach((btn) =>
        btn.classList.toggle("active", btn.dataset.bgMap === id),
      );
    };

    this.el.querySelectorAll("[data-bg-map]").forEach((btn) => {
      btn.onclick = () => {
        this.g.audio.start();
        this.g.audio.play("ui");
        setBackdropMap(btn.dataset.bgMap);
      };
    });

    this.el.querySelectorAll("[data-quick-mode]").forEach((btn) => {
      btn.onclick = () => {
        this.g.audio.start();
        this.g.audio.play("ui");
        this.options.mode = btn.dataset.quickMode;
        this.el.querySelectorAll("[data-quick-mode]").forEach((b) =>
          b.classList.toggle("active", b.dataset.quickMode === this.options.mode),
        );
        const sub = this.el.querySelector("#cs2-cta-mode");
        if (sub) sub.textContent = modeNameMap[this.options.mode] || "COMPETITIVO 5v5 · MR12";
      };
    });

    this.el.querySelectorAll("[data-agent-team]").forEach((btn) => {
      btn.onclick = () => {
        this.g.audio.start();
        this.g.audio.play("ui");
        const side = btn.dataset.agentTeam === "ct" ? "ct" : "t";
        this.menuAgentTeam = side;
        this.options.team = side;
        this.el.querySelectorAll("[data-agent-team]").forEach((b) =>
          b.classList.toggle("active", b.dataset.agentTeam === side),
        );
        this.agentShowcase?.setTeam(side);
        updateSquadUi(side);
      };
    });

    this.el.querySelectorAll("[data-agent-pose]").forEach((btn) => {
      btn.onclick = () => {
        this.g.audio.start();
        this.g.audio.play("ui");
        const p = btn.dataset.agentPose === "knife" ? "knife" : "gun";
        this.menuAgentPose = p;
        this.el.querySelectorAll("[data-agent-pose]").forEach((b) =>
          b.classList.toggle("active", b.dataset.agentPose === p),
        );
        this.agentShowcase?.setPose(p);
      };
    });

    this.button("deploy", () => {
      const options = {
        ...this.options,
        map: this.lastHomeMap || this.options.map || "de_dust2",
        weapon: this.p.weapon,
      };
      this.launchWithCourseCheck(options);
    });
    this.button("open-play-lobby", () => this.play());
    this.button("home-arsenal", () => this.loadout("sniper"));
    this.button("quick-surf", () => {
      this.options.mode = "surf";
      this.options.map = "surf_kitsune";
      this.mapFilter = "surf_bhop";
      this.play();
    });
    this.button("quick-bhop", () => {
      this.options.mode = "bhop";
      this.options.map = "bhop_badges";
      this.mapFilter = "surf_bhop";
      this.play();
    });

    clearTimeout(this.homeMapTimer);
    this.g.setMenuPreview(bgId).catch(() => {});
  }
  play() {
    this.options.modifier = "standard";
    this.options.map = resolveMapId(this.options.map);
    const mode = this.options.mode;
    const defusalMode = mode === "competitive" || mode === "casual";
    const selectedMap = MAPS[this.options.map];
    const selectedTheme = MAP_THEMES[this.options.map] || {};
    const allMaps = Object.values(MAPS);
    const surfBhopIds = new Set(REAL_CS_MAP_IDS);
    const activeFilter = this.mapFilter === "combat" ? "defusal" : (this.mapFilter || (mode === "surf" || mode === "bhop" ? "surf_bhop" : "defusal"));
    const filteredMaps = activeFilter === "surf_bhop"
      ? allMaps.filter(m => surfBhopIds.has(m.id))
      : activeFilter === "defusal"
        ? allMaps.filter(m => m.defusal)
        : allMaps;
    this.g.setMenuPreview(this.options.map).catch(() => {});

    const isChill = mode === "surf" || mode === "bhop";
    const modeGroups = [
      ["Plant Bomb 5v5", ["competitive", "casual"]],
      ["Combate & Mira", ["deathmatch", "training"]],
      ["Surf & Bhop Reais", ["surf", "bhop"]],
    ];

    const mapBrowser = `
      <div class="lobby-map-browser panel lobby-maps-clean">
        <div class="lobby-map-header-clean">
          <div class="map-filter-tabs">
            <button type="button" class="map-filter-btn ${activeFilter === "defusal" ? "active" : ""}" data-map-filter="defusal">PLANT BOMB CS2 (${DEFUSAL_MAP_IDS.length})</button>
            <button type="button" class="map-filter-btn ${activeFilter === "surf_bhop" ? "active" : ""}" data-map-filter="surf_bhop">SURF &amp; BHOP (${REAL_CS_MAP_IDS.length})</button>
            <button type="button" class="map-filter-btn ${activeFilter === "all" ? "active" : ""}" data-map-filter="all">TODOS (${allMaps.length})</button>
          </div>
          <span class="map-count-pill">${filteredMaps.length} MAPAS</span>
        </div>
        <div class="photo-map-grid ${activeFilter === "all" ? "grid-20" : activeFilter === "surf_bhop" ? "grid-8" : "grid-6"}">${filteredMaps.map(m => {
          const th = MAP_THEMES[m.id] || {};
          const active = m.id === this.options.map;
          return `<button type="button" data-select-map="${m.id}" class="photo-map-card ${active ? "selected" : ""}" style="--map-accent:${th.accent || "#71dace"}">
            <img class="map-photo" src="${getMapPreviewUrl(m.id)}" alt="${esc(m.name)}" loading="lazy">
            <span class="pmap-badge">${esc(th.badge || m.biome)}</span>
            <div class="pmap-info">
              <strong>${esc(m.name)}</strong>
            </div>
          </button>`;
        }).join("")}</div>
      </div>`;

    this.shell(
      `<section class="play-clean-wrap">
        ${mapBrowser}
        <aside class="panel launch-clean-card">
          <div class="launch-map-hero launch-hero-compact" style="--map-accent:${selectedTheme.accent || "#71dace"}">
            <img src="${getMapPreviewUrl(selectedMap.id)}" alt="${esc(selectedMap.name)}">
            <div class="launch-map-overlay">
              <small>${esc(selectedTheme.badge || selectedMap.biome)}</small>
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
                  <span>APERTE <b>[R]</b> PARA VOLTAR AO INÍCIO DA FASE</span>
                </div>`
              : defusalMode
                ? `<div class="two">
                    <label class="clean-field">SEU TIME INICIAL<select id="lobby-team">
                      <option value="t" ${this.options.team !== "ct" ? "selected" : ""}>TERRORISTA (Plantar C4)</option>
                      <option value="ct" ${this.options.team === "ct" ? "selected" : ""}>CONTRATERRORISTA (Desarmar)</option>
                    </select></label>
                    <label class="clean-field">DIFICULDADE BOTS<select id="difficulty">${DIFFICULTIES.map((d, i) => `<option value="${i}" ${i === this.options.difficulty ? "selected" : ""}>${d.name}</option>`).join("")}</select></label>
                  </div>
                  <div class="chill-mode-box chill-compact">
                    <strong>5v5 OFICIAL · ${mode === "competitive" ? "MR12 (13 ROUNDS)" : "CASUAL (8 ROUNDS)"}</strong>
                    <p>4 aliados + você vs 5 inimigos. Troca de lados após o ${mode === "competitive" ? "12º" : "7º"} round. Aperte <b>[B]</b> na base para comprar armas e granadas!</p>
                  </div>`
                : `<div class="two">
                    <label class="clean-field">BOTS<select id="difficulty">${DIFFICULTIES.map((d, i) => `<option value="${i}" ${i === this.options.difficulty ? "selected" : ""}>${d.name}</option>`).join("")}</select></label>
                    ${mode === "deathmatch" ? `<label class="clean-field">META<select id="score">${[15, 25, 30, 50].map(n => `<option value="${n}" ${n === this.options.score ? "selected" : ""}>${n} KILLS</option>`).join("")}</select></label>` : ""}
                  </div>`
            }
          </div>

          <button class="primary full start-match-clean" id="start">${defusalMode ? "INICIAR PARTIDA 5v5" : "INICIAR PARTIDA"} <span>↗</span></button>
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
        if (this.mapFilter === "surf_bhop") this.mapFilter = "defusal";
        if (surfMaps.includes(this.options.map) || bhopMaps.includes(this.options.map)) this.options.map = "de_dust2";
      }
      this.play();
    };
    this.el.querySelectorAll("[data-select-map]").forEach(b => b.onclick = () => {
      const nextMap = resolveMapId(b.dataset.selectMap);
      this.options.map = nextMap;
      if (nextMap.startsWith("surf")) this.options.mode = "surf";
      else if (nextMap.startsWith("bhop")) this.options.mode = "bhop";
      else if (this.options.mode === "surf" || this.options.mode === "bhop") this.options.mode = "competitive";
      this.play();
    });
    const teamSel = this.el.querySelector("#lobby-team");
    if (teamSel) teamSel.onchange = e => { this.options.team = e.target.value; };
    for (const id of ["difficulty", "score"]) {
      const node = this.el.querySelector("#" + id);
      if (node) node.onchange = e => { this.options[id] = Number(e.target.value); };
    }
    this.button("start", () => {
      const options = { ...this.options, weapon: this.p.weapon };
      this.launchWithCourseCheck(options);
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
          ["DANO", w.damage + " DMG", Math.min(100, (w.damage / 115) * 100)],
          ["CADÊNCIA", Math.round(60 / w.interval) + " RPM", Math.min(100, (60 / w.interval / 850) * 100)],
          ["PREÇO", "$" + (w.price || 0), Math.min(100, ((w.price || 0) / 5000) * 100)],
        ];

    this.shell(
      `<section class="page garage-page garage-clean">
        <div class="garage-top-row">
          <div class="arsenal-tabs">
            <button id="garage-snipers" class="arsenal-tab ${!knife ? "active" : ""}"><span>ARMAS</span><b>24 MODELOS CS2</b></button>
            <button id="garage-knives" class="arsenal-tab ${knife ? "active" : ""}"><span>FACAS</span><b>22 MODELOS CS2</b></button>
          </div>
          ${knife ? `<input id="knife-search" class="knife-search-inline" type="search" placeholder="Buscar faca (ex: Karambit, Butterfly, Bayonet)…">` : `<span class="arsenal-hint-pill">SKINS 100% REAIS DO CS2 · ESCOLHA ARMA &amp; SKIN PADRÃO</span>`}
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
  toggleBuyMenu() {
    if (!this.g.match?.defusal || !this.g.player?.alive) return;
    if (this.buyMenuOpen) this.closeBuyMenu();
    else this.openBuyMenu();
  }
  openBuyMenu() {
    if (!this.buyEl || !this.g.match?.defusal) return;
    this.buyMenuOpen = true;
    this.g.input.overlayOpen = true;
    this.g.input.clear();
    document.exitPointerLock?.();
    this.buyEl.hidden = false;
    this.renderBuyMenu();
  }
  closeBuyMenu() {
    this.buyMenuOpen = false;
    this.g.input.overlayOpen = false;
    if (this.buyEl) this.buyEl.hidden = true;
    if (this.g.running && !this.g.paused && !this.g.cheatMenuOpen) {
      this.g.input.lock();
    }
  }
  renderBuyMenu() {
    if (!this.buyEl || !this.buyMenuOpen) return;
    const g = this.g;
    const p = g.player;
    const m = g.match;
    const inZone = !g.world?.buyZones?.length || g.world.inBuyZone(p.pos, p.team);
    const timeOk = m.phase === "freeze" || m.buyLeft > 0;
    const canBuyNow = p.alive && inZone && timeOk;
    const statusText = !inZone
      ? "FORA DA ZONA DE COMPRA DA BASE"
      : !timeOk
        ? "TEMPO DE COMPRA ESGOTADO"
        : m.phase === "freeze"
          ? "FASE DE COMPRA ATIVA"
          : `TEMPO DE COMPRA: ${Math.ceil(m.buyLeft)}s`;

    const buyCard = (id, label, price, owned, disabled, sub = "") => `
      <button type="button" class="buy-item ${owned ? "owned" : ""}" data-buy-id="${id}" ${disabled ? "disabled" : ""}>
        <div class="buy-item-top"><strong>${esc(label)}</strong><span>${owned ? "EQUIPADO" : "$" + price}</span></div>
        ${sub ? `<small>${esc(sub)}</small>` : ""}
      </button>`;

    this.buyEl.innerHTML = `
      <div class="buy-modal panel">
        <div class="buy-head">
          <div>
            <span class="buy-team-pill ${p.team === "ct" ? "ct" : "t"}">${p.team === "ct" ? "CONTRATERRORISTA" : "TERRORISTA"}</span>
            <strong>LOJA CS2 · COMPRAR [B]</strong>
          </div>
          <div class="buy-status ${canBuyNow ? "ok" : "warn"}">${statusText}</div>
          <div class="buy-cash">$ ${num(p.money || 0)}</div>
          <button type="button" class="buy-close" id="buy-close-btn">FECHAR [B]</button>
        </div>
        <div class="buy-columns">
          ${BUY_MENU_CATEGORIES.map((cat) => {
            if (cat.items) {
              const rows = cat.items
                .filter((it) => canTeamBuy(it.id, p.team))
                .map((it) => {
                  const owned =
                    (it.id === "kevlar" && p.armor >= 100) ||
                    (it.id === "kevlarHelmet" && p.armor >= 100 && p.helmet) ||
                    (it.id === "defuseKit" && p.hasDefuseKit);
                  const cost = getItemPrice(it.id, p);
                  const disabled = !canBuyNow || owned || (p.money || 0) < cost;
                  return buyCard(it.id, it.name, cost, owned, disabled, it.id === "defuseKit" ? "5s em vez de 10s" : "");
                })
                .join("");
              return `<div class="buy-col"><h4>${cat.title}</h4>${rows}</div>`;
            }
            const rows = cat.ids
              .filter((id) => canTeamBuy(id, p.team))
              .map((id) => {
                if (cat.id === "grenades") {
                  const u = SC_UTILITY_CATALOG[id];
                  const qty = countGrenadeType(g.weapon.grenades, id);
                  const maxSame = u.max || 1;
                  const full = qty >= maxSame || countTotalGrenades(g.weapon.grenades) >= 4;
                  const disabled = !canBuyNow || full || (p.money || 0) < u.price;
                  return buyCard(id, u.name, u.price, full, disabled, `${qty}/${maxSame}`);
                }
                const w = WEAPONS[id];
                const slotEntry = g.weapon.slots?.[w.slot];
                const owned = slotEntry?.id === id;
                const disabled = !canBuyNow || owned || (p.money || 0) < w.price;
                return buyCard(id, w.name, w.price, owned, disabled, `${w.damage} DMG · ${w.mag} BALAS`);
              })
              .join("");
            return `<div class="buy-col"><h4>${cat.title}</h4>${rows}</div>`;
          }).join("")}
        </div>
      </div>`;

    this.buyEl.querySelector("#buy-close-btn")?.addEventListener("click", () => this.closeBuyMenu());
    this.buyEl.querySelectorAll("[data-buy-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.buyId;
        if (!canTeamBuy(id, p.team) || !canBuyNow) return;
        const cost = getItemPrice(id, p);
        if ((p.money || 0) < cost) return;
        let bought = false;
        if (id === "kevlar") {
          p.armor = 100; bought = true;
        } else if (id === "kevlarHelmet") {
          p.armor = 100; p.helmet = true; bought = true;
        } else if (id === "defuseKit") {
          p.hasDefuseKit = true; bought = true;
        } else if (SC_UTILITY_CATALOG[id]) {
          bought = g.weapon.giveGrenade(id);
        } else if (WEAPONS[id]) {
          bought = g.weapon.giveWeapon(id);
        }
        if (bought) {
          p.money -= cost;
          g.audio.play("ui");
          this.renderBuyMenu();
        }
      });
    });
  }
  stopHomeTimers() {
    clearTimeout(this.homeMapTimer);
    this.homeMapTimer = null;
    this.voteToken = (this.voteToken || 0) + 1;
    this.garage?.dispose(); this.garage = null;
    this.agentShowcase?.dispose(); this.agentShowcase = null;
  }
  hide() {
    this.stopHomeTimers();
    this.buyMenuOpen = false;
    if (this.buyEl) this.buyEl.hidden = true;
    this.g.input.overlayOpen = false;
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
    const defusalSummary = g.match.defusal
      ? `<div class="panel result-rating"><span>CONTRATERRORISTAS <b>${r.scoreCT ?? 0}</b></span><strong>${r.win ? "VITÓRIA" : "DERROTA"}</strong><span>TERRORISTAS <b>${r.scoreT ?? 0}</b></span><h3>ROUND FINAL ${g.match.round}</h3></div>`
      : "";
    this.shell(
      `<section class="page result"><div class="eyebrow">${MODES[g.match.mode]} / ${g.world.meta.name} ${r.aborted ? " / ENCERRADA ANTES DO FIM" : ""}</div><h2 class="result-title">${r.result === "WIN" ? "VITÓRIA" : r.result === "LOSS" ? "DERROTA" : "SESSÃO CONCLUÍDA"}<span class="accent">.</span></h2><p>+ ${r.xp} XP <span class="muted">/ NÍVEL ${g.profile.level}</span></p><div class="stats-grid">${[
        ["KILLS", g.player.kills],
        ["DEATHS", g.player.deaths],
        ["K/D", (g.player.kills / Math.max(1, g.player.deaths)).toFixed(2)],
        ["HEADSHOTS", s.headshots],
        ["ACCURACY", r.accuracy.toFixed(1) + "%"],
        ["LONGEST KILL", s.longestKill.toFixed(1) + "m"],
      ]
        .map(([l, v]) => `<div><small>${l}</small><b>${v}</b></div>`)
        .join("")}</div>${defusalSummary}<div class="panel result-coaching"><h3>PRÓXIMO PASSO</h3><p>${esc(r.tip||"")}</p><p>${r.previousAccuracy==null?"Primeira referência de precisão registrada.":`Precisão: ${(r.accuracy-r.previousAccuracy)>=0?"+":""}${(r.accuracy-r.previousAccuracy).toFixed(1)} pontos percentuais sobre suas últimas partidas.`}</p></div>${g.match.mode === "competitive" ? `<div class="panel result-rating"><span>MMR ANTERIOR <b>${r.before}</b></span><strong>${r.delta >= 0 ? "+" : ""}${r.delta}</strong><span>NOVO MMR <b>${r.after}</b></span><h3>${rank(r.after)}</h3></div>` : ""}<div class="result-actions"><button class="primary" id="again">JOGAR NOVAMENTE ↗</button><button class="secondary" id="result-menu">VOLTAR AO MENU</button>${g.replay.best?'<button class="secondary" id="watch-replay">MELHOR JOGADA</button><button class="secondary" id="save-replay">SALVAR VÍDEO</button>':""}</div></section>`,
    );
    this.button("again", () => g.start(g.match.options));
    this.button("result-menu", () => g.menu());
    this.button("watch-replay",()=>g.replay.play());
    this.button("save-replay",()=>g.replay.play(true));
  }
  credits() {
    this.shell(
      `<section class="page credits"><div class="eyebrow">FEITO PARA JOGAR LOCALMENTE</div><h2>${esc(CONFIG.NAME)}</h2><p>FPS de sniper com movimento, bots e progressão local.<br>SKYBREAK é original. COMPOUND, FACILITY, HIGHLANDS, WAREHOUSE, ARENA PVP (Ruins), WASTELAND, OUTPOST e BADLANDS usam cenas geradas diretamente pelo código original do OpenFire. MERIDIAN STATION, HALCYON SPIRE e VESPER FOUNDRY usam as cenas oficiais exportadas da release IONFALL 0.9.7. Pickups incompatíveis não são exibidos como itens falsos.<br>Design e integração: OpenAI, sob direção do solicitante.</p><h3>TECNOLOGIA & LICENÇAS</h3><p>Three.js r170 — MIT, em vendor/THREE-LICENSE.txt.<br>three-mesh-bvh — MIT, em vendor/THREE-MESH-BVH-LICENSE.txt.<br>OpenFire — MIT, em vendor/OPENFIRE-LICENSE.txt; assets Kenney usados pelo projeto são CC0.<br>IONFALL 0.9.7 — MIT, em vendor/IONFALL-LICENSE.txt.<br>HTML, CSS, JavaScript, WebGL, Web Audio e localStorage. Sem conta ou telemetria.</p><h3>CONTROLES PADRÃO</h3><p>WASD · mover / SHIFT · correr / SPACE · pular / CTRL · glide<br>Segurar Q · lançar e puxar grapple; soltar · retrair / E · dash / R · recarregar<br>F · trocar faca/sniper / C · inspecionar<br>Mouse esquerdo · tiro/golpe / direito · mira / TAB · placar / ESC · pausa</p><p class="hint">Jogo desenvolvido para teclado e mouse. Ranking e saves são locais.</p></section>`,
    );
  }
  _drawRadar(w, p, g) {
    const canvas = this.nodes["radar-canvas"];
    const meta = w?.radar;
    if (!canvas || !meta) return;
    const useLower = !!(meta.lowerUrl && meta.lowerAlt != null && p.pos.y < meta.lowerAlt);
    const activeUrl = useLower ? meta.lowerUrl : meta.url;
    if (activeUrl !== this.radarMapUrl) {
      this.radarMapUrl = activeUrl;
      const img = new Image();
      img.onload = () => { if (this.radarMapUrl === activeUrl) this.radarImg = img; };
      img.src = activeUrl;
      this.radarImg = null;
    }
    const ctx = canvas.getContext("2d");
    const size = canvas.width;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = "rgba(8, 15, 22, 0.92)";
    ctx.fillRect(0, 0, size, size);

    const toPx = (pos) => {
      const sx = pos.x / 0.0254;
      const sy = -pos.z / 0.0254;
      return { x: (sx - meta.pos_x) / meta.scale, y: (meta.pos_y - sy) / meta.scale };
    };

    const pp = toPx(p.pos);
    const zoom = 0.24; // 240px view window centered around player (1024 base)
    ctx.save();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
    ctx.clip();

    if (this.radarImg) {
      ctx.translate(size / 2, size / 2);
      ctx.rotate(p.yaw);
      const drawScale = size / (1024 * zoom);
      ctx.drawImage(this.radarImg, -pp.x * drawScale, -pp.y * drawScale, 1024 * drawScale, 1024 * drawScale);
    }

    const plotDot = (worldPos, color, radius = 4, label = "") => {
      const dp = toPx(worldPos);
      const dx = (dp.x - pp.x) * (size / (1024 * zoom));
      const dy = (dp.y - pp.y) * (size / (1024 * zoom));
      const rx = dx * Math.cos(p.yaw) - dy * Math.sin(p.yaw) + size / 2;
      const ry = dx * Math.sin(p.yaw) + dy * Math.cos(p.yaw) + size / 2;
      const clx = Math.max(8, Math.min(size - 8, rx));
      const cly = Math.max(8, Math.min(size - 8, ry));
      if (label) {
        ctx.fillStyle = "rgba(0,0,0,0.65)";
        ctx.fillRect(clx - 8, cly - 8, 16, 16);
        ctx.fillStyle = color;
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(label, clx, cly);
      } else {
        ctx.beginPath();
        ctx.arc(clx, cly, radius, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        ctx.strokeStyle = "#081018";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    };

    for (const s of w.bombsites || []) {
      plotDot(s.center, "#ffd166", 5, s.name || "A");
    }
    if (g.utility?.c4Planted) {
      plotDot(g.utility.c4Planted.pos, (Math.floor(g.time * 5) % 2 === 0) ? "#ff3b3b" : "#ffd166", 5, "C4");
    } else if (g.utility?.c4Drop && p.team === "t") {
      plotDot(g.utility.c4Drop.pos, "#ff5c33", 4.5, "C4");
    }
    for (const b of g.bots) {
      if (!b.alive) continue;
      const ally = g.isAlly(p, b);
      const spotted = !ally && g.world.visible(p.eye, new g.player.pos.constructor(b.pos.x, b.pos.y + 1.4, b.pos.z));
      if (ally || spotted) {
        plotDot(b.pos, b.team === "ct" ? "#56c7ff" : "#ff9d47", 4);
      }
    }

    // Player FOV cone & dot at center
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.beginPath();
    ctx.moveTo(size / 2, size / 2);
    ctx.arc(size / 2, size / 2, 26, -Math.PI * 0.72, -Math.PI * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.restore();
  }
  hud() {
    const g = this.g,
      p = g.player,
      s = this.p.settings,
      m = g.match;
    this.h.hidden = false;
    if (!this.hudReady) {
      this.h.innerHTML = `<div id="flash-overlay"></div><div id="radar-wrap"><canvas id="radar-canvas" width="180" height="180"></canvas><span id="radar-place"></span></div><div id="cs2-topbar"><div class="cs2-team ct"><b id="cs2-ct-alive">5</b><span id="cs2-ct-score">0</span></div><div class="cs2-clock-box"><small id="cs2-round-label">R1</small><strong id="cs2-timer">01:55</strong><span id="cs2-bomb-badge"></span></div><div class="cs2-team t"><span id="cs2-t-score">0</span><b id="cs2-t-alive">5</b></div></div><div class="hud-top"><div><small><span id="hud-map"></span> / <span id="hud-mode"></span></small><b id="hud-score"></b></div><div class="timer" id="hud-time"></div><div id="perf"></div></div><div id="feed"></div><div id="scope"><div class="scope-h"></div><div class="scope-v"></div><div class="scope-dot"></div><div class="scope-ticks"></div><span id="scope-readout"></span><span class="scope-brand">ZD / OPTICS</span></div><div id="crosshair"></div><div id="hitmarker">×</div><div id="grapple-indicator">◇</div><div id="damage-overlay"></div><div id="damage-direction"><i></i></div><div id="speed-lines"></div><div id="spawn-wash"></div><div id="damage-number"></div><div id="combat-status"></div><div id="muzzle"></div><div id="medal"></div><div id="hud-objective"></div><div id="action-prompt"></div><div id="plant-bar-wrap"><b id="plant-label"></b><div><i id="plant-bar"></i></div></div><div id="phase-banner"></div><div id="flow-combo"></div><div id="rival-status"></div><div class="hud-bottom"><div class="health"><small>SAÚDE &amp; COLETE</small><div class="hp-armor-row"><strong id="health"></strong><span id="armor-box"></span><span id="cash-box"></span></div><div class="hp-track"><i id="hp-bar"></i></div></div><div class="abilities" id="abilities-box"><div><kbd id="q-key"></kbd><span>GRAPPLE</span><b id="grapple-cd"></b></div><div><kbd id="e-key"></kbd><span>DASH</span><b id="dash-cd"></b></div><span id="movement-status"></span></div><div id="slot-strip"></div><div class="ammo"><small id="gun-name"></small><strong id="ammo"></strong><span id="reserve"></span><p id="reload"></p></div></div><div id="death-screen"><div class="death-frame"><span class="death-eyebrow">ELIMINADO / <span id="death-map"></span></span><div class="death-title">ABATIDO<span>.</span></div><div class="death-rule"></div><div class="death-attacker"><span class="death-emblem">◇</span><div><small>POR</small><h2 id="death-name"></h2><span id="death-weapon"></span></div></div><div class="death-details"><div><small>DISTÂNCIA</small><b id="death-distance"></b></div><div><small>IMPACTO</small><b id="death-zone"></b></div></div><p id="death-tip"></p><div class="respawn-label"><span id="death-state"></span><b id="respawn-count"></b></div><div class="respawn-track"><i id="respawn-progress"></i></div><small class="death-footer">AGUARDE O PRÓXIMO ROUND OU ASSISTA SUA EQUIPE.</small></div></div><div id="scoreboard"></div><div id="tutorial"></div><div id="debug-info"></div>`;
      this.hudReady = true;
      this.nodes = {};
      this.h.querySelectorAll("[id]").forEach((n) => (this.nodes[n.id] = n));
    }
    const n = this.nodes;
    const text = (id, v) => {
      if (n[id] && n[id].textContent !== String(v)) n[id].textContent = v;
    };
    const isDef = !!m.defusal;

    n["flash-overlay"].style.opacity = s.reduceFlashes ? Math.min(0.2, g.flashBlind || 0) : Math.min(1, g.flashBlind || 0);
    n["radar-wrap"].style.display = isDef && !isCourse(m) ? "flex" : "none";
    n["cs2-topbar"].style.display = isDef ? "flex" : "none";
    document.querySelector(".hud-top").style.display = isDef ? "none" : "flex";
    n["abilities-box"].style.display = isDef || isCourse(m) ? "none" : "flex";

    if (isDef) {
      this._drawRadar(g.world, p, g);
      const place = g.world.getPlaceName?.(p.pos) || g.world.meta.name;
      text("radar-place", place);
      const aliveCT = g.actors.filter((a) => a.alive && a.team === "ct").length;
      const aliveT = g.actors.filter((a) => a.alive && a.team === "t").length;
      text("cs2-ct-alive", aliveCT);
      text("cs2-t-alive", aliveT);
      text("cs2-ct-score", m.teamScore?.ct ?? 0);
      text("cs2-t-score", m.teamScore?.t ?? 0);
      text("cs2-round-label", m.phase === "freeze" ? `COMPRA R${m.round}` : `ROUND ${m.round}`);
      const tSec = m.phase === "freeze" ? m.phaseLeft : m.bombPlanted ? (g.utility?.c4Planted?.timer ?? 0) : m.roundTimeLeft;
      const mm = Math.floor(Math.max(0, tSec) / 60);
      const ss = Math.floor(Math.max(0, tSec) % 60).toString().padStart(2, "0");
      text("cs2-timer", m.bombPlanted ? "C4" : `${mm}:${ss}`);
      n["cs2-timer"].classList.toggle("c4-armed", !!m.bombPlanted);
      text("cs2-bomb-badge", m.bombPlanted ? (p.team === "ct" ? "DESARME A C4!" : "PROTEJA A C4") : "");

      // Action prompt & Plant/Defuse progress bar
      const c4 = g.utility?.c4Planted;
      const inBuy = g.world?.inBuyZone?.(p.pos, p.team) && (m.phase === "freeze" || m.buyLeft > 0);
      const nearDrop = g.utility?.nearestPickup?.(p.pos, 2.2);
      const inSite = g.weapon?._playerInBombsite?.();
      let prompt = "";
      if (p.alive) {
        if (p.team === "ct" && c4 && !c4.exploded && p.pos.distanceTo(c4.pos) < 2.5 && !g.weapon.isDefusing) {
          prompt = `[E] DESARMAR C4 (${p.hasDefuseKit ? "5s KIT" : "10s"})`;
        } else if (p.team === "t" && p.hasC4 && !c4 && inSite && !g.weapon.isPlanting) {
          prompt = `[E] ou [M1 c/ C4] PLANTAR NO SITE ${inSite.name}`;
        } else if (nearDrop) {
          prompt = `[E] PEGAR ${WEAPONS[nearDrop.weaponId]?.name || nearDrop.weaponId.toUpperCase()}`;
        } else if (inBuy && !this.buyMenuOpen) {
          prompt = `[B] ABRIR LOJA ($${num(p.money || 0)}) · ${Math.ceil(m.buyLeft)}s`;
        }
      }
      text("action-prompt", prompt);
      const showBar = !!(g.weapon.isPlanting || g.weapon.isDefusing);
      n["plant-bar-wrap"].style.display = showBar ? "block" : "none";
      if (showBar) {
        const pct = Math.round((g.weapon.isPlanting ? g.weapon.plantProgress : g.weapon.defuseProgress) * 100);
        text("plant-label", g.weapon.isPlanting ? "PLANTANDO C4…" : "DESARMANDO C4…");
        n["plant-bar"].style.width = `${pct}%`;
      }
    } else {
      text("action-prompt", "");
      n["plant-bar-wrap"].style.display = "none";
    }

    const activeGunId = g.weapon.getActiveWeaponId?.() || this.p.weapon;
    const activeGunSpec = WEAPONS[activeGunId] || g.weapon.spec;

    n.scope.style.display = p.ads && !g.weapon.reloadLeft ? "block" : "none";
    n.scope.style.opacity = Math.min(1, g.weapon.adsBlend * 1.7);
    text(
      "scope-readout",
      (activeGunSpec?.name || "OPTICS") + " / " + (s.fov / Math.max(10, p.adsFov || 34)).toFixed(1) + "×",
    );
    const intensity = Math.min(1, Math.max(0, (Math.hypot(p.vel.x, p.vel.z) - 11) / 15));
    n["speed-lines"].style.opacity = s.effects && !s.reduceMotion && p.alive ? intensity * 0.6 : 0;
    n["spawn-wash"].style.opacity = !s.reduceFlashes && p.alive ? Math.max(0, 0.45 - (g.time - p.spawnAt) * 1.5) : 0;
    n["damage-direction"].style.opacity = s.damageIndicator && g.time - g.hurtAt < 1 && p.alive ? Math.max(0, 1 - (g.time - g.hurtAt)) : 0;
    n["damage-direction"].style.transform = `translate(-50%,-50%) rotate(${g.damageAngle || 0}rad)`;
    text("damage-number", s.hitmarker && g.time - g.hitAt < 0.7 ? g.lastDamageNumber || "" : "");
    n["damage-number"].style.opacity = Math.max(0, 1 - (g.time - g.hitAt) / 0.7);
    n["damage-number"].style.transform = `translate(-50%,${-Math.min(20, (g.time - g.hitAt) * 35)}px)`;
    text(
      "combat-status",
      !p.alive ? "" : p.spawnProtection > 0 ? "PROTEÇÃO DE SPAWN" : "",
    );
    this.h.classList.toggle("is-dead", !p.alive);
    this.h.classList.toggle("zen-mode", m.mode === "surf" || m.mode === "bhop");
    this.h.classList.toggle("low-health", p.hp < 30 && p.alive && !s.reduceFlashes);
    this.h.classList.toggle("reduced-motion", s.reduceMotion);
    n.crosshair.style.display = s.crosshair && !p.ads ? "block" : "none";
    const dynSpread = (g.weapon.sprayKick || 0) * 14 + Math.min(8, Math.hypot(p.vel.x, p.vel.z) * 0.65);
    n.crosshair.style.width = n.crosshair.style.height = s.crosshairSize * 2 + dynSpread + "px";
    n.crosshair.style.opacity = s.crosshairOpacity;
    n.hitmarker.style.opacity = s.hitmarker && g.time - g.hitAt < 0.18 ? 1 : 0;
    n.hitmarker.style.color = g.headHit ? "#dfff77" : "white";
    n["grapple-indicator"].style.opacity = 0;
    n["damage-overlay"].style.opacity = s.damageIndicator && !s.reduceFlashes ? Math.max(0, 1 - (g.time - g.hurtAt) * 2) : 0;
    n.muzzle.style.opacity = 0;

    text("health", Math.ceil(p.hp));
    n["hp-bar"].style.width = p.hp + "%";
    text("armor-box", isDef ? `🛡 ${Math.round(p.armor || 0)}${p.helmet ? "+CAP" : ""}${p.hasDefuseKit ? " · KIT" : ""}` : "");
    text("cash-box", isDef ? `$${num(p.money || 0)}` : "");

    const sl = g.weapon.activeSlot;
    text("ammo", sl >= 3 ? (sl === 5 ? "C4" : sl === 4 ? String(g.weapon.getActiveGrenade()?.count || 1) : "∞") : g.weapon.ammo.toString().padStart(2, "0"));
    text("reserve", sl === 3 ? "FACA" : sl === 4 ? "GRANADA" : sl === 5 ? "EXPLOSIVO" : " / " + g.weapon.reserve);
    const heldLabel = sl === 3
      ? (g.weapon.knife.spec.displayName || g.weapon.knife.spec.name).toUpperCase()
      : sl === 4
        ? (SC_UTILITY_CATALOG[g.weapon.getActiveGrenade()?.id]?.name || "GRANADA")
        : sl === 5
          ? "C4 EXPLOSIVO"
          : getGunConfig(activeGunId).displayName;
    text("gun-name", heldLabel);
    text("reload", g.weapon.reloadLeft ? "RECARREGANDO " + g.weapon.reloadLeft.toFixed(1) + "s" : "");

    // Slot strip 1..5
    if (isDef || !isCourse(m)) {
      const s1 = g.weapon.slots?.[1]?.id;
      const s2 = g.weapon.slots?.[2]?.id;
      const grList = g.weapon.grenades || [];
      const pills = [
        s1 ? `<span class="${sl === 1 ? "on" : ""}"><b>1</b>${WEAPONS[s1].name}</span>` : "",
        s2 ? `<span class="${sl === 2 ? "on" : ""}"><b>2</b>${WEAPONS[s2].name}</span>` : "",
        `<span class="${sl === 3 ? "on" : ""}"><b>3</b>FACA</span>`,
        grList.length ? `<span class="${sl === 4 ? "on" : ""}"><b>4</b>${grList.map((gr) => `${SC_UTILITY_CATALOG[gr.id]?.shortModel}${gr.count > 1 ? "×" + gr.count : ""}`).join("·")}</span>` : "",
        p.hasC4 ? `<span class="c4 ${sl === 5 ? "on" : ""}"><b>5</b>C4</span>` : "",
      ].filter(Boolean).join("");
      if (n["slot-strip"].innerHTML !== pills) n["slot-strip"].innerHTML = pills;
    } else {
      n["slot-strip"].innerHTML = "";
    }

    text("hud-map", g.world.meta.name);
    text("hud-mode", MODES[m.mode]);
    text("hud-score", `${p.kills} / ${m.limit} KILLS · ${p.deaths} D`);
    const sec = m.phase !== "playing" ? m.phaseLeft : isCourse(m) ? m.time : Math.max(0, m.duration - m.time);
    const clock = Math.floor(sec / 60).toString().padStart(2, "0") + ":" + Math.floor(sec % 60).toString().padStart(2, "0");
    n["hud-time"].classList.toggle("urgent", m.phase === "playing" && !isCourse(m) && sec <= 60);
    text("phase-banner", m.phase === "freeze" ? `ROUND ${m.round} · COMPRA (${Math.ceil(m.phaseLeft)}s)` : m.phase === "warmup" ? "AQUECIMENTO - " + clock : m.phase === "countdown" ? String(Math.max(1, Math.ceil(m.phaseLeft))) : "");
    n["phase-banner"].classList.toggle("countdown", m.phase === "countdown");
    text("flow-combo", "");
    text("rival-status", m.rival ? `RIVAL: ${m.rival} · ${m.rivals.get(m.rival)} ABATES` : "");
    text("hud-time", clock);
    text("medal", g.time - g.medalAt < 2.5 ? g.medal : "");
    if (this.lastMedal !== g.medalAt) {
      this.lastMedal = g.medalAt;
      n.medal.classList.remove("medal-pop");
      if (g.time - g.medalAt < 0.1 && !s.reduceMotion) {
        void n.medal.offsetWidth;
        n.medal.classList.add("medal-pop");
      }
    }
    text("perf", s.showFPS ? `${g.fps.toFixed(0)} FPS / ${g.frameMs.toFixed(1)} ms` : "");
    const stageInfo = g.world.stageZones?.[m.currentStage || 0];
    text(
      "hud-objective",
      stageInfo
        ? `FASE ${(m.currentStage || 0) + 1}/${g.world.stageZones.length} · ${stageInfo.name} · VOLTAS ${m.loops || 0}`
        : isDef
          ? `${p.team === "ct" ? "DEFENDA SITES A / B" : p.hasC4 ? "LEVE E PLANTE A C4 NO SITE A OU B" : "PROTEJA O PORTADOR DA C4"}`
          : m.mode === "training"
            ? `TIROS ${m.stats.shots} · ACERTOS ${m.stats.hits} · HS ${m.stats.headshots}`
            : "",
    );

    if (g.time - this.lastHud > 0.15) {
      n.feed.innerHTML = g.feed.filter((f) => g.time - f.at < 5).map((f) => `<div>${esc(f.text)}</div>`).join("");
      if (g.input.held("scoreboard")) {
        if (isDef) {
          const teamTable = (tm, title) => {
            const list = g.actors.filter((a) => a.team === tm).sort((a, b) => b.kills - a.kills);
            return `<div class="sb-team"><h4>${title} (${m.teamScore[tm]})</h4><table><thead><tr><th>JOGADOR</th><th>K</th><th>D</th><th>$</th><th>STATUS</th></tr></thead><tbody>${list
              .map((a) => `<tr class="${a.isPlayer ? "accent" : ""}"><td>${esc(a.name)}</td><td>${a.kills}</td><td>${a.deaths}</td><td>$${num(a.money || 0)}</td><td>${a.alive ? (a.hasC4 ? "C4" : "VIVO") : "MORTO"}</td></tr>`)
              .join("")}</tbody></table></div>`;
          };
          n.scoreboard.innerHTML = `<div class="panel sb-defusal"><h3>${g.world.meta.name} · ROUND ${m.round}</h3><div class="sb-cols">${teamTable("ct", "CONTRATERRORISTAS (CT)")}${teamTable("t", "TERRORISTAS (TR)")}</div></div>`;
        } else {
          n.scoreboard.innerHTML = `<div class="panel"><h3>${g.world.meta.name} / PLACAR</h3><table><thead><tr><th>PLAYER</th><th>KILLS</th><th>DEATHS</th><th>K/D</th></tr></thead><tbody>${[...g.actors]
            .sort((a, b) => b.kills - a.kills)
            .map((a) => `<tr class="${a.isPlayer ? "accent" : ""}"><td>${esc(a.name)}</td><td>${a.kills}</td><td>${a.deaths}</td><td>${(a.kills / Math.max(1, a.deaths)).toFixed(2)}</td></tr>`)
            .join("")}</tbody></table></div>`;
        }
      }
      this.lastHud = g.time;
    }
    n.scoreboard.style.display = g.input.held("scoreboard") ? "grid" : "none";
    n["death-screen"].style.display = p.alive ? "none" : "grid";
    if (!p.alive) {
      const d = g.deathInfo || { killer: g.world.meta.name, weapon: "—", distance: 0, zone: "torso" };
      text("death-map", g.world.meta.name);
      text("death-name", d.killer);
      text("death-weapon", d.weapon);
      text("death-distance", ["void", "water", "fall", "bomb", "fire"].includes(d.zone) ? "—" : d.distance.toFixed(1) + " m");
      text("death-zone", d.zone === "head" ? "HEADSHOT" : d.zone === "bomb" ? "EXPLOSÃO C4" : d.zone === "fire" ? "MOLOTOV" : "ABATE");
      text("death-state", isDef ? "PRÓXIMO ROUND" : "RETORNO À ARENA");
      text("respawn-count", isDef ? "AGUARDE" : Math.max(0, p.deathTimer).toFixed(1) + "s");
      n["respawn-progress"].style.width = isDef ? "100%" : `${100 * (1 - Math.max(0, p.deathTimer) / Math.max(0.2, getModeRules(m.mode).respawn))}%`;
      text("death-tip", isDef ? "Você volta no próximo round com sua equipe." : "Reposicione e use cobertura.");
    }
    n.tutorial.style.display = this.p.tutorial ? "none" : "block";
    if (!this.p.tutorial) {
      n.tutorial.innerHTML = isDef
        ? `<b>CONTROLES CS2</b> <span><kbd>WASD</kbd> MOVER</span><span><kbd>SHIFT</kbd> ANDAR</span><span><kbd>CTRL</kbd> AGACHAR</span><span><kbd>1-5</kbd> SLOTS</span><span><kbd>B</kbd> LOJA</span><span><kbd>E</kbd> PLANTAR / DESARMAR / PORTA</span><span><kbd>G</kbd> DROPAR</span><button id="skip-tutorial">FECHAR DICA</button>`
        : `<b>DICA</b> <span><kbd>R</kbd> REINICIAR FASE</span><span><kbd>M</kbd> CHEATS/FLY</span><button id="skip-tutorial">FECHAR</button>`;
      const skip = n.tutorial.querySelector("button");
      if (skip) skip.onclick = () => { this.p.tutorial = true; this.g.profile.save(); };
    }
    text("debug-info", s.debug ? `POS ${p.pos.toArray().map((v) => v.toFixed(1)).join(", ")} | VEL ${p.vel.length().toFixed(1)}` : "");
  }
}
