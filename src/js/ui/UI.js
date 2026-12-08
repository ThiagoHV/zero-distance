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
    .replace("Space", "ESPAÇO");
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
  shell(content, active = "") {
    this.voteToken = (this.voteToken || 0) + 1;
    this.garage?.dispose(); this.garage=null;
    this.el.hidden = false;
    this.h.hidden = true;
    document.querySelector("#shade").className = "menu-shade";
    this.el.innerHTML = `<header><a class="brand" href="#" id="home">Z<span> / </span>D</a><nav>${[
      ["play", "PLAY"],
      ["loadout", "GARAGEM"],
      ["rank", "RANK"],
      ["training", "TRAINING"],
      ["stats", "STATISTICS"],
      ["settings", "SETTINGS"],
    ]
      .map(
        ([id, title]) =>
          `<button data-nav="${id}" class="${active === id ? "active" : ""}">${title}</button>`,
      )
      .join(
        "",
      )}</nav><div class="profile-chip"><span class="dot"></span> LOCAL <b>${esc(this.p.name)}</b><span class="level">LV ${this.g.profile.level}</span></div></header>${content}<footer><span><i class="dot"></i> 100% OFFLINE / SEM CONTA / SEU PROGRESSO</span><button id="credits">CRÉDITOS</button><span>${CONFIG.VERSION} · PC EDITION</span></footer>`;
    this.button("home", () => this.home());
    this.button("credits", () => this.credits());
    this.el.querySelectorAll("[data-nav]").forEach(
      (b) =>
        (b.onclick = () => {
          const id = b.dataset.nav;
          if (id === "play") this.play();
          if (id === "loadout") this.loadout();
          if (id === "rank") this.rank();
          if (id === "training") {
            this.options.mode = "training";
            this.play();
          }
          if (id === "stats") this.stats();
          if (id === "settings") {
            this.settingOrigin = "home";
            this.settings();
          }
        }),
    );
  }
  home() {
    const maps=Object.values(MAPS);
    this.shell(
      `<section class="hero home-hero">
        <div class="eyebrow"><span></span> PRECISÃO EM MOVIMENTO</div>
        <h1>${esc(CONFIG.NAME.split(" ")[0])}<br><em>${esc(CONFIG.NAME.split(" ").slice(1).join(" "))}</em></h1>
        <p>Sniper, velocidade e movimento em arenas feitas para dominar rotas.<br>Escolha o ritmo. O mapa muda. A precisão fica.</p>
        <div class="hero-actions"><button class="primary" id="deploy">JOGAR AGORA <span>↗</span></button><button class="secondary" id="practice">TREINAR</button></div>
        <div class="hero-meta"><span><b>${maps.length}</b> ARENAS</span><span>SNIPER MOVEMENT · LOCAL / OFFLINE</span></div>
      </section>
      <aside class="map-card home-map-card" id="home-map-card">
        <div class="home-map-top"><div class="eyebrow" id="home-map-index">ROTAÇÃO DE MAPAS</div><span class="home-map-timer">5s</span></div>
        <h2 id="home-map-name">CARREGANDO</h2>
        <p id="home-map-description">Preparando arena…</p>
        <div class="map-tags" id="home-map-tags"></div>
        <div class="map-line"></div>
        <small id="home-map-source">ZERO DISTANCE</small>
        <div class="home-map-progress"><i></i></div>
      </aside>
      <div class="home-bottom"><span>SEU RANK LOCAL <b>${rank(this.p.mmr)}</b> ${num(this.p.mmr)} MMR</span><span>PRÓXIMO NÍVEL <b>${num(this.p.xp)} XP</b></span></div>`,
      "play",
    );
    this.button("deploy", () => this.play());
    this.button("practice", () => { this.options.mode = "training"; this.play(); });
    const token=this.voteToken, ids=maps.map(m=>m.id);
    const pick=()=>{
      if(token!==this.voteToken)return;
      let choices=ids.filter(id=>id!==this.lastHomeMap);
      if(!choices.length)choices=ids;
      const id=choices[Math.floor(Math.random()*choices.length)],meta=MAPS[id];
      this.lastHomeMap=id;
      this.g.setMenuPreview(id).catch(()=>{});
      const card=this.el.querySelector("#home-map-card");
      if(card){card.classList.remove("map-swap");void card.offsetWidth;card.classList.add("map-swap");}
      const put=(sel,value)=>{const n=this.el.querySelector(sel);if(n)n.textContent=value;};
      put("#home-map-index",`ARENA ${meta.index} / ${String(maps.length).padStart(2,"0")}`);
      put("#home-map-name",meta.name);
      put("#home-map-description",meta.description);
      put("#home-map-source",meta.source);
      const tags=this.el.querySelector("#home-map-tags");if(tags)tags.innerHTML=meta.tags.map(t=>`<span>${esc(t)}</span>`).join("");
      this.homeMapTimer=setTimeout(pick,5000);
    };
    clearTimeout(this.homeMapTimer);
    pick();
  }
  play() {
    if (this.options.mode !== "sandbox") this.options.bots = Math.max(1, this.options.bots);
    if (this.options.mode === "duel" && ![5,9,15,25].includes(this.options.score)) this.options.score=5;
    this.options.map=resolveMapId(this.options.map);
    const mode=this.options.mode,voteMode=usesMapVote(mode),selectedMap=MAPS[this.options.map],maps=Object.values(MAPS);
    const modeInfo={
      casual:["PARTIDA PERSONALIZADA","Regras flexíveis, aquecimento e bots configuráveis.","COMPETIÇÃO"],
      deathmatch:["FREE FOR ALL","Todos contra todos. O primeiro a atingir o limite domina a arena.","COMPETIÇÃO"],
      duel:["1 × 1","Um rival, séries curtas e nenhum lugar para esconder erro.","COMPETIÇÃO"],
      competitive:["RATING LOCAL","Bots adaptados ao seu MMR e votação de mapa antes do aquecimento.","COMPETIÇÃO"],
      sandbox:["SEM LIMITES","Explore mapas, pratique rotas e ajuste bots durante a sessão.","LIVRE"],
      training:["PRECISÃO","Sete padrões de alvo para medir consistência e velocidade.","TREINO"],
      movement:["TIME TRIAL","Percurso contra o fantasma do seu melhor tempo por mapa.","TREINO"],
      challenges:["SKILL TEST","Objetivos rápidos com modificadores e seed compartilhável.","TREINO"],
      survival:["ONDAS","Sobreviva a ondas crescentes e escolha melhorias temporárias.","ESPECIAL"],
      hunt:["CONTRA O RELÓGIO","Eliminações devolvem tempo. Pare e o relógio vence.","ESPECIAL"],
    };
    const groups=[["COMPETIÇÃO",["casual","deathmatch","duel","competitive"]],["LIVRE / TREINO",["sandbox","training","movement","challenges"]],["ESPECIAL",["survival","hunt"]]];
    const modeCards=groups.map(([group,ids])=>`<div class="mode-section"><div class="mode-section-title">${group}</div><div class="mode-grid">${ids.map(id=>`<button class="mode ${mode===id?"selected":""}" data-mode="${id}"><small>${modeInfo[id][2]}</small><strong>${MODES[id]}</strong><p>${modeInfo[id][1]}</p><span>↗</span></button>`).join("")}</div></div>`).join("");
    const mapPicker=voteMode
      ? `<div class="map-vote-inline premium"><span>VOTAÇÃO AUTOMÁTICA</span><strong>4 MAPAS SORTEADOS DE ${maps.length}</strong><small>Você e os bots votam antes do aquecimento. Cada partida oferece quatro arenas aleatórias.</small></div>`
      : `<div class="map-picker-head"><span>MAPA</span><b>${selectedMap.name}</b><small>${selectedMap.source}</small></div><div class="map-picker">${maps.map(m=>`<button data-select-map="${m.id}" class="map-pick ${m.id===this.options.map?"selected":""}"><span>${m.index}</span><div><b>${m.name}</b><small>${m.subtitle}</small></div><i>↗</i></button>`).join("")}</div><div class="map-config-note"><strong>${selectedMap.name}</strong><span>${selectedMap.description}</span><small>${selectedMap.tags.join(" · ")}</small></div>`;
    const botDisabled=["duel","training","movement"].includes(mode);
    const showBots=!["movement","training"].includes(mode);
    const showScore=["casual","deathmatch","duel","competitive"].includes(mode);
    const showMinutes=["casual","deathmatch","competitive","hunt"].includes(mode);
    const showDifficulty=!["movement"].includes(mode);
    const showModifier=mode!=="competitive";
    const warm=["casual","deathmatch","duel","competitive","survival","hunt"].includes(mode);
    const specific=mode==="challenges"
      ? `<label>DESAFIO<select id="challenge">${Object.entries(CHALLENGES).map(([id,c])=>`<option value="${id}" ${id===(this.options.challenge||"precision")?"selected":""}>${c.name}</option>`).join("")}</select></label><p class="hint config-callout">${CHALLENGES[this.options.challenge||"precision"].description}</p>`
      : "";
    this.shell(
      `<section class="page play-page">
        <div class="page-heading"><div><div class="eyebrow">MATCH LAB / ${modeInfo[mode][0]}</div><h2>ESCOLHA COMO JOGAR<span class="accent">.</span></h2></div><div class="mode-summary"><small>MODO ATUAL</small><b>${MODES[mode]}</b><span>${warm?"60s DE AQUECIMENTO":"INÍCIO IMEDIATO"}</span></div></div>
        <div class="play-layout"><div class="mode-browser">${modeCards}</div>
        <aside class="panel match-config premium-panel">
          <div class="config-title"><div><small>CONFIGURAR PARTIDA</small><h3>${MODES[mode]}</h3></div><span>${modeInfo[mode][0]}</span></div>
          ${mapPicker}
          <div class="config-section"><h4>IDENTIDADE & EQUIPAMENTO</h4>
            <label>NOME LOCAL<input id="player-name" maxlength="24" value="${esc(this.p.name)}"></label>
            <label>SNIPER<select id="weapon">${Object.entries(WEAPONS).map(([id,w])=>`<option value="${id}" ${id===this.p.weapon?"selected":""}>${w.name}</option>`).join("")}</select></label>
          </div>
          <div class="config-section"><h4>REGRAS DO MODO</h4>
            ${showDifficulty?`<label>DIFICULDADE<select id="difficulty" ${mode==="competitive"?"disabled":""}>${DIFFICULTIES.map((d,i)=>`<option value="${i}" ${i===this.options.difficulty?"selected":""}>${d.name}</option>`).join("")}</select></label>`:""}
            ${showBots?`<label>BOTS <output id="bot-count">${mode==="duel"?1:this.options.bots}</output><input id="bots" type="range" min="${mode==="sandbox"?0:1}" max="20" value="${mode==="duel"?1:this.options.bots}" ${botDisabled?"disabled":""}></label>`:""}
            <div class="two">
              ${showScore?`<label>${mode==="duel"?"MELHOR DE":"LIMITE DE KILLS"}<select id="score">${(mode==="duel"?[5,9,15,25]:[5,9,15,25,50]).map(n=>`<option ${n===this.options.score?"selected":""}>${n}</option>`).join("")}</select></label>`:""}
              ${showMinutes?`<label>MINUTOS<select id="minutes">${[1,3,5,10,20].map(n=>`<option ${n===this.options.minutes?"selected":""}>${n}</option>`).join("")}</select></label>`:""}
            </div>
            ${showModifier?`<label>MODIFICADOR<select id="modifier">${Object.entries(MODIFIERS).map(([id,label])=>`<option value="${id}" ${id===(this.options.modifier||"standard")?"selected":""}>${label}</option>`).join("")}</select></label>`:""}
            ${specific}
          </div>
          <div class="config-section share-rules"><h4>SEED / REGRAS COMPARTILHÁVEIS</h4><label>CÓDIGO DE DESAFIO<input id="challenge-code" maxlength="1500" placeholder="Cole um código ZD2-…"></label><div class="two"><button class="secondary" id="share-rules">GERAR CÓDIGO</button><button class="secondary" id="import-rules">APLICAR CÓDIGO</button></div></div>
          <p class="hint mode-hint">${mode==="competitive"?"MMR local · votação de mapa · 60s de aquecimento · abandonar conta como derrota.":mode==="sandbox"?"Sem placar obrigatório. Explore o mapa e ajuste o ritmo.":mode==="training"?"Alvos parados, móveis, rápidos, pequenos, distantes, aéreos e temporários.":warm?"Aquecimento sem XP/placar antes da partida real.":"Começa imediatamente, sem aquecimento."}</p>
          <button class="primary full start-match" id="start">${mode==="competitive"?"FIND MATCH · LOCAL":"INICIAR PARTIDA"} <span>↗</span></button>
        </aside></div>
      </section>`,
      "play",
    );
    this.el.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>{this.options.mode=b.dataset.mode;this.play();});
    this.el.querySelectorAll("[data-select-map]").forEach(b=>b.onclick=()=>{this.options.map=resolveMapId(b.dataset.selectMap);this.play();});
    for(const id of ["difficulty","bots","score","minutes"]){
      const node=this.el.querySelector("#"+id);if(!node)continue;
      node.onchange=e=>{this.options[id]=Number(e.target.value);if(id==="bots"){const o=this.el.querySelector("#bot-count");if(o)o.textContent=e.target.value;}};
    }
    const weapon=this.el.querySelector("#weapon");if(weapon)weapon.onchange=e=>{this.p.weapon=e.target.value;this.g.profile.save();};
    const playerName=this.el.querySelector("#player-name");if(playerName)playerName.onchange=e=>{this.p.name=e.target.value.trim().slice(0,24)||"PLAYER";this.g.profile.save();};
    const modifier=this.el.querySelector("#modifier");if(modifier)modifier.onchange=e=>{this.options.modifier=e.target.value;};
    const challenge=this.el.querySelector("#challenge");if(challenge)challenge.onchange=e=>{this.options.challenge=e.target.value;this.play();};
    this.button("share-rules",()=>{if(!this.options.seed)this.options.seed=Math.floor(Math.random()*2147483646)+1;const field=this.el.querySelector("#challenge-code");field.value=encodeChallenge({...this.options,weapon:this.p.weapon});field.select();this.g.toast("Código pronto. Copie e compartilhe as regras e a semente.");});
    this.button("import-rules",()=>{try{const options=decodeChallenge(this.el.querySelector("#challenge-code").value.trim());this.options=options;this.p.weapon=options.weapon;this.g.profile.save();this.play();this.g.toast("Regras aplicadas.");}catch(e){this.g.toast(e.message);}});
    this.button("start",()=>{const options={...this.options,weapon:this.p.weapon};if(usesMapVote(options.mode))this.mapVote(options);else this.g.start(options);});
  }
  mapVote(options) {
    options={...options,map:resolveMapId(options.map)};
    if(!options.seed)options.seed=Math.floor(Math.random()*2147483646)+1;
    const all=Object.values(MAPS),rng=seededRandom((options.seed^0x5f3759df)>>>0||1),pool=[...all];
    for(let i=pool.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
    const maps=pool.slice(0,Math.min(4,pool.length));
    const botCount=options.mode==="duel"?1:Math.max(1,Math.min(BOT_VOTER_NAMES.length,options.bots||6));
    const tallies=Object.fromEntries(maps.map(m=>[m.id,0])),events=[];
    this.shell(`<section class="page map-vote-page"><div class="page-heading"><div><div class="eyebrow">LOBBY LOCAL / ${MODES[options.mode]}</div><h2>VOTAÇÃO DE MAPA<span class="accent">.</span></h2></div><div class="mode-summary"><small>POOL</small><b>4 / ${all.length}</b><span>MAPAS SORTEADOS</span></div></div><p class="map-vote-lead">Vote em uma das quatro arenas sorteadas. ${botCount} ${botCount===1?"bot vota":"bots votam"} como jogadores reais do lobby.</p><div class="map-vote-grid">${maps.map(m=>`<button class="map-vote-card" data-vote-map="${m.id}"><small>${m.index} / ${m.subtitle}</small><strong>${m.name}</strong><p>${m.description}</p><div>${m.tags.map(t=>`<span>${t}</span>`).join("")}</div><em>${m.source}</em><b data-vote-count="${m.id}">0 VOTOS</b></button>`).join("")}</div><div class="panel map-vote-status"><div><small>VOTAÇÃO ENCERRA EM</small><strong id="map-vote-time">6.0s</strong></div><div id="map-vote-feed">AGUARDANDO VOTOS…</div></div></section>`,"play");
    const token=this.voteToken,endAt=performance.now()+Math.max(6000,1200+botCount*280);let playerVote=null,finished=false;
    const update=()=>{if(token!==this.voteToken)return;maps.forEach(m=>{const n=this.el.querySelector(`[data-vote-count="${m.id}"]`);if(n)n.textContent=`${tallies[m.id]} ${tallies[m.id]===1?"VOTO":"VOTOS"}`;});this.el.querySelectorAll("[data-vote-map]").forEach(b=>b.classList.toggle("selected",b.dataset.voteMap===playerVote));const feed=this.el.querySelector("#map-vote-feed");if(feed)feed.innerHTML=events.slice(-6).reverse().map(v=>`<span><b>${esc(v.name)}</b> → ${esc(MAPS[v.map].name)}</span>`).join("")||"AGUARDANDO VOTOS…";};
    this.el.querySelectorAll("[data-vote-map]").forEach(button=>button.onclick=()=>{if(finished)return;if(playerVote)tallies[playerVote]--;playerVote=button.dataset.voteMap;tallies[playerVote]++;events.push({name:this.p.name||"PLAYER",map:playerVote});update();});
    const botVotes=Array.from({length:botCount},(_,i)=>({name:BOT_VOTER_NAMES[i],map:maps[Math.floor(rng()*maps.length)].id}));
    botVotes.forEach((v,i)=>setTimeout(()=>{if(token!==this.voteToken||finished)return;tallies[v.map]++;events.push(v);update();},650+i*250));
    const ticker=setInterval(()=>{if(token!==this.voteToken||finished){clearInterval(ticker);return;}const left=Math.max(0,(endAt-performance.now())/1000),node=this.el.querySelector("#map-vote-time");if(node)node.textContent=left.toFixed(1)+"s";if(left<=0){finished=true;clearInterval(ticker);const best=Math.max(...Object.values(tallies)),tied=maps.filter(m=>tallies[m.id]===best),winner=(playerVote&&tied.some(m=>m.id===playerVote)?MAPS[playerVote]:tied[Math.floor(rng()*tied.length)]||maps[0]);options.map=winner.id;const title=this.el.querySelector(".map-vote-page h2");if(title)title.innerHTML=`${winner.name} VENCEU<span class="accent">.</span>`;const status=this.el.querySelector(".map-vote-status");if(status)status.classList.add("resolved");this.el.querySelectorAll("[data-vote-map]").forEach(b=>{b.disabled=true;b.classList.toggle("winner",b.dataset.voteMap===winner.id);});const timer=this.el.querySelector("#map-vote-time");if(timer)timer.textContent="AQUECIMENTO";setTimeout(()=>{if(token===this.voteToken)this.g.start(options);},900);}},100);
    update();
  }
  loadout(kind = this.garageKind || "sniper") {
    this.garageKind=kind;
    const knife=kind==="knife", catalog=knife?KNIVES:WEAPONS, id=knife?this.p.knife:this.p.weapon, w=catalog[id];
    const mastery=this.p.mastery[this.p.weapon]||0;
    if(knife)this.p.knifeSkin=resolveKnifeSkin(id,this.p.knifeSkin);
    const skin=knife?KNIFE_SKINS[id][this.p.knifeSkin]:null;
    const knifeVersion=knife&&['v1','v2','v3'].includes(this.p.knifeVersion)?this.p.knifeVersion:'v1';
    const descriptions={scout:"Leve e rápida. Domine os flancos.",ranger:"Versátil. Um tiro limpo no torso resolve.",titan:"Potência pesada. Cada disparo exige compromisso.",viper:"Semiautomática. Doze chances, dano menor.",spectre:"Dispersão mínima. Precisão e mobilidade.",rail:"Dois disparos de força máxima. Recarga longa."};
    this.shell(`<section class="page garage-page"><div class="eyebrow">EQUIPAMENTO / OFICINA SKYBREAK</div><div class="garage-heading"><h2>SUA GARAGEM<span class="accent">.</span></h2><div><button id="garage-snipers" class="${knife?'secondary':'primary'}">SNIPERS</button> <button id="garage-knives" class="${knife?'primary':'secondary'}">FACAS</button></div></div><div class="garage-stage"><canvas id="garage-view" aria-label="Prévia 3D do equipamento; arraste para girar"></canvas><div class="garage-name"><small>${knife?'LÂMINA / TROCA RÁPIDA':'PRECISION SERIES / '+this.p.skin.toUpperCase()}</small><h2>${w.name}</h2>${knife?`<div class="knife-finish"><strong id="knife-skin-name">${skin.name}</strong><span id="knife-rarity" data-rarity="${skin.rarity}">${skin.rarity}</span></div>`:''}<p>${knife?'F troca entre faca e sniper':descriptions[id]}</p></div><span class="garage-drag">ARRASTE PARA GIRAR · MODELO 3D</span></div><div class="garage-stats">${(knife?[["DANO",w.damage],["INTERVALO",w.interval+"s"],["ALCANCE",w.range+"m"],["MOBILIDADE","1.20×"]]:[["DANO",w.damage],["PENTE",w.mag+" balas"],["RESERVA",w.reserve],["RECARGA",w.reload+"s"],["CADÊNCIA",Math.round(60/w.interval)+" /min"],["ZOOM",(90/w.zoom).toFixed(1)+"×"],["MOBILIDADE",w.mobility.toFixed(2)+"×"],["DISPERSÃO SEM MIRA",(w.spread*180/Math.PI).toFixed(2)+"°"]]).map(([label,value])=>`<div><small>${label}</small><b>${value}</b></div>`).join("")}</div><p class="hint">${knife?"M1: golpe leve · M2: golpe pesado · C: inspecionar · F: trocar arma. Cada lâmina mantém o balanceamento atual.":"Precisão com mira: sem dispersão aleatória. Quanto menor a dispersão sem mira, mais concentrado o tiro."}</p>${knife?`<div class="knife-version-toggle panel"><div class="knife-version-copy"><small>MODELO / ANIMAÇÕES</small><strong>${knifeVersion.toUpperCase()}</strong><span>V1 base · V2 alternativa · V3: rigs, timings, variantes e áudio de primeira pessoa</span></div><div class="knife-version-buttons"><button data-knife-version="v1" aria-pressed="${knifeVersion==='v1'}" class="${knifeVersion==='v1'?'selected':''}"><b>V1</b><small>BASE</small></button><button data-knife-version="v2" aria-pressed="${knifeVersion==='v2'}" class="${knifeVersion==='v2'?'selected':''}"><b>V2</b><small>ALTERNATIVA</small></button><button data-knife-version="v3" aria-pressed="${knifeVersion==='v3'}" class="${knifeVersion==='v3'?'selected':''}"><b>V3</b><small>CS2</small></button></div></div>`:''}<div class="garage-selector">${Object.entries(catalog).map(([key,item])=>`<button data-equipment="${key}" class="${key===id?'selected':''}"><small>${knife?'LÂMINA':'SNIPER'}</small><strong>${item.name}</strong><span>${item.damage} DMG · ${knife?item.range+'m':item.mag+' BALAS'}</span></button>`).join("")}</div>${knife?`<div class="knife-finishes" aria-label="Acabamentos da faca">${Object.entries(KNIFE_SKINS[id]).map(([key,finish])=>`<button data-knife-skin="${key}" aria-pressed="${key===this.p.knifeSkin}" class="${key===this.p.knifeSkin?'selected':''}"><i style="background:linear-gradient(120deg,${finish.colors.join(',')})"></i><strong>${finish.name}</strong><small data-rarity="${finish.rarity}">${finish.rarity}</small></button>`).join('')}</div><p class="hint">Todos os acabamentos disponíveis · Somente visual</p>`:`<div class="panel mastery-panel"><div><small>DOMÍNIO DA ${w.name}</small><h3>${mastery} ELIMINAÇÕES</h3><p>${mastery>=50?'AURA DOURADA DESBLOQUEADA':mastery>=15?'AURA VIOLETA DESBLOQUEADA · PRÓXIMA: 50':'PRÓXIMA RECOMPENSA: AURA VIOLETA EM 15'}</p><progress max="50" value="${Math.min(50,mastery)}"></progress></div><div class="swatches">${[['mint','#8cc8bf'],['ember','#d48652'],['frost','#99c8da'],['carbon','#46516c']].map(([key,c])=>`<button data-skin="${key}" style="--skin:${c}" class="${key===this.p.skin?'selected':''}" title="${key}" aria-label="Acabamento ${key}"></button>`).join('')}</div><span class="hint">Recompensas visuais. Nenhum bônus de dano.</span></div>`}</section>`,"loadout");
    this.button("garage-snipers",()=>this.loadout("sniper"));this.button("garage-knives",()=>this.loadout("knife"));
    this.el.querySelectorAll('[data-equipment]').forEach(button=>button.onclick=()=>{this.p[knife?'knife':'weapon']=button.dataset.equipment;if(knife)this.p.knifeSkin='default';this.g.profile.save();this.loadout(kind);});
    this.el.querySelectorAll('[data-skin]').forEach(button=>button.onclick=()=>{this.p.skin=button.dataset.skin;this.g.profile.save();this.loadout(kind);});
    this.el.querySelectorAll('[data-knife-version]').forEach(button=>button.onclick=()=>{const version=button.dataset.knifeVersion;if(version===this.p.knifeVersion)return;this.p.knifeVersion=version;this.g.profile.save();this.loadout('knife');});
    this.garage=new Garage(this.g,this.el.querySelector('#garage-view'),knife);
    this.el.querySelectorAll('[data-knife-skin]').forEach(button=>button.onclick=()=>{
      this.p.knifeSkin=button.dataset.knifeSkin;this.g.profile.save();this.garage.setKnifeSkin(this.p.knifeSkin);this.g.weapon.knife.setSkin(this.p.knifeSkin);
      const finish=KNIFE_SKINS[id][this.p.knifeSkin];this.el.querySelector('#knife-skin-name').textContent=finish.name;
      const rarity=this.el.querySelector('#knife-rarity');rarity.textContent=finish.rarity;rarity.dataset.rarity=finish.rarity;
      this.el.querySelectorAll('[data-knife-skin]').forEach(b=>{const selected=b===button;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));});
    });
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
    this.shell(
      `<section class="page"><div class="eyebrow">${esc(this.p.name)} / NÍVEL ${this.g.profile.level}</div><h2>CADA TIRO CONTA<span class="accent">.</span></h2><div class="stats-grid">${[
        ["PARTIDAS", s.matches],
        ["VITÓRIAS", s.wins],
        ["DERROTAS", s.losses],
        ["KILLS", s.kills],
        ["DEATHS", s.deaths],
        ["K/D", (s.kills / Math.max(1, s.deaths)).toFixed(2)],
        ["HEADSHOTS", s.headshots],
        ["ACCURACY", (s.shots ? (s.hits / s.shots) * 100 : 0).toFixed(1) + "%"],
        ["TIROS", s.shots],
        ["ACERTOS", s.hits],
        ["LONGEST KILL", s.longestKill.toFixed(1) + "m"],
        ["AIRSHOTS", s.airshots],
        ["NO SCOPES", s.noScopes],
        ["GRAPPLE KILLS", s.grappleKills],
        ["DASH KILLS", s.dashKills],
        ["TEMPO", Math.floor(s.playtime / 60) + " min"],
        ["XP", this.p.xp],
        ["SNIPER ESCOLHIDA", WEAPONS[this.p.weapon].name],
        [
          "RECORDE PERCURSO",
          this.p.records.movement
            ? this.p.records.movement.toFixed(2) + "s"
            : "—",
        ],
        ["RECORDE TREINO", this.p.records.training],
      ]
        .map(([l, v]) => `<div><small>${l}</small><b>${v}</b></div>`)
        .join(
          "",
        )}</div><h3>ÚLTIMAS PARTIDAS</h3><div class="table-wrap"><table><thead><tr><th>DATA</th><th>MODO</th><th>RESULTADO</th><th>K / D</th><th>PRECISÃO</th><th>HS</th><th>MMR</th></tr></thead><tbody>${this.p.history.map((h) => `<tr><td>${new Date(h.date).toLocaleDateString("pt-BR")}</td><td>${esc(MODES[h.mode] || h.mode)}</td><td class="accent">${h.result}</td><td>${h.kills} / ${h.deaths}</td><td>${h.accuracy.toFixed(1)}%</td><td>${h.headshots}</td><td>${h.before} → ${h.after}</td></tr>`).join("") || '<tr><td colspan="7">Sua primeira partida começa aqui.</td></tr>'}</tbody></table></div></section>`,
      "stats",
    );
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
              `<label>${{ forward: "Frente", back: "Trás", left: "Esquerda", right: "Direita", jump: "Pular", sprint: "Sprint", glide: "Glide", grapple: "Grapple", dash: "Dash", reload: "Recarregar", quickSwap: "Troca rápida", inspect: "Inspecionar", scoreboard: "Placar", pause: "Pausar", fire: "Atirar", scope: "Mira" }[a]}<button data-bind="${a}" class="key">${key(k)}</button></label>`,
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
      content = `<div class="data-actions"><button class="primary" id="export">EXPORTAR PROGRESSO ↓</button><button class="secondary" id="import">IMPORTAR PROGRESSO ↑</button><button class="secondary" id="reset-settings">RESTAURAR CONFIGURAÇÕES</button><button class="danger" id="delete-progress">APAGAR PROGRESSO</button></div><p class="hint">Save v${CONFIG.SAVE_VERSION} · localStorage.<br>Importações são validadas antes da confirmação. Faça backups para trocar de navegador ou endereço local.</p>`;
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
  hide() {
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
            )}</select></label><label>VIAJAR PARA<select id="teleport"><option value="">ESCOLHA A REGIÃO</option>${this.g.world.regions.map((r, i) => `<option value="${i}">${r[0]}</option>`).join("")}</select></label><button class="secondary" id="reset-player">RESETAR PERSONAGEM</button><p id="live-count">${this.g.bots.length} bots ativos</p></div>`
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
        )}</div><div class="panel result-coaching"><h3>PRÓXIMO PASSO</h3><p>${esc(r.tip||"")}</p><p>${r.previousAccuracy==null?"Primeira referência de precisão registrada.":`Precisão: ${(r.accuracy-r.previousAccuracy)>=0?"+":""}${(r.accuracy-r.previousAccuracy).toFixed(1)} pontos percentuais sobre suas últimas partidas.`}</p>${g.match.mode==="survival"?`<p>Você chegou à onda ${g.match.wave}.</p>`:""}</div>${g.match.mode === "competitive" ? `<div class="panel result-rating"><span>MMR ANTERIOR <b>${r.before}</b></span><strong>${r.delta >= 0 ? "+" : ""}${r.delta}</strong><span>NOVO MMR <b>${r.after}</b></span><h3>${rank(r.after)}</h3></div>` : ""}<div class="result-actions"><button class="primary" id="again">JOGAR NOVAMENTE ↗</button><button class="secondary" id="result-menu">VOLTAR AO MENU</button>${g.replay.best?'<button class="secondary" id="watch-replay">MELHOR JOGADA</button><button class="secondary" id="save-replay">SALVAR VÍDEO</button>':""}<button class="secondary" id="result-code">COMPARTILHAR DESAFIO</button><textarea id="result-challenge-code" readonly hidden aria-label="Código de desafio"></textarea></div></section>`,
    );
    this.button("again", () => usesMapVote(g.match.mode) ? this.mapVote(g.match.options) : g.start(g.match.options));
    this.button("result-menu", () => g.menu());
    this.button("watch-replay",()=>g.replay.play());
    this.button("save-replay",()=>g.replay.play(true));
    this.button("result-code",()=>{const field=this.el.querySelector('#result-challenge-code');field.hidden=false;field.value=encodeChallenge(g.match.options);field.select();g.toast("Copie o código para disputar as mesmas regras.");});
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
      g.weapon.spec.name +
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
    text("gun-name", g.weapon.melee ? g.weapon.knife.spec.name : g.weapon.spec.name);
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
        ? `${m.rounds[0]} : ${m.rounds[1]} / ROUND ${m.round}`
        : `${p.kills} K / ${p.deaths} D`,
    );
    const sec = m.phase !== "playing" ? m.phaseLeft : m.mode === "hunt" ? m.huntLeft : m.mode === "challenges" ? Math.max(0,CHALLENGES[m.options.challenge].duration-m.time) : ["sandbox", "movement", "survival"].includes(m.mode) ? m.time : Math.max(0,m.duration-m.time);
    const clock=Math.floor(sec/60).toString().padStart(2,"0")+":"+Math.floor(sec%60).toString().padStart(2,"0");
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
    n["grapple-cd"].parentElement.style.setProperty(
      "--charge",
      `${100 * (1 - p.grappleCD / CONFIG.GRAPPLE_COOLDOWN)}%`,
    );
    n["dash-cd"].parentElement.style.setProperty(
      "--charge",
      `${100 * (1 - p.dashCD / CONFIG.DASH_COOLDOWN)}%`,
    );
    text(
      "perf",
      s.showFPS
        ? `${g.fps.toFixed(0)} FPS / ${g.frameMs.toFixed(1)} ms / ${g.renderer.info.render.calls} calls / ${num(g.renderer.info.render.triangles)} tris`
        : "",
    );
    text(
      "hud-objective",
      isCourse(m)
        ? `CHECKPOINT ${Math.min(6, m.checkpoint + 1)}/6 · ${g.world.checkpoints[m.checkpoint]?.label || "CONCLUÍDO"} · ${m.time.toFixed(2)}s`
        : m.mode === "training"
          ? `TIROS ${m.stats.shots} · ACERTOS ${m.stats.hits} · HS ${m.stats.headshots} · PRECISÃO ${(m.stats.shots ? (100 * m.stats.hits) / m.stats.shots : 0).toFixed(0)}% · SEQUÊNCIA ${m.stats.streak} · REAÇÃO ${m.stats.reactionCount ? (m.stats.reactionSum / m.stats.reactionCount).toFixed(2) : "—"}s`
          : "",
    );
    if (m.mode === "survival") text("hud-objective",`ONDA ${m.wave} · ${g.bots.filter(b=>b.alive).length} INIMIGOS · DANO ${m.upgrades.damage.toFixed(1)}×`);
    if (m.mode === "hunt") text("hud-objective","CAÇADA · KILL +4s / HEADSHOT +3s / AÉREO +2s");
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
        100 * (1 - Math.max(0, p.deathTimer) / CONFIG.RESPAWN_TIME) + "%";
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
