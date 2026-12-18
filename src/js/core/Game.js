import { normalizeOptions, seededRandom, isCourse, isTargets, isDefusal, getModeRules } from "../systems/Rules.js";
import { Flow } from "../systems/Flow.js";
import { Replay } from "../systems/Replay.js";
import * as T from "../../vendor/three.module.js";
import { CONFIG, WEAPONS } from "../config.js";
import { Input } from "./Input.js";
import { AudioEngine } from "./Audio.js";
import { Skybreak } from "../world/Skybreak.js";
import { Player } from "../player/Player.js";
import { Sniper } from "../weapons/Sniper.js";
import { UtilityManager } from "../weapons/UtilityManager.js";
import { Bot } from "../ai/Bot.js";
import { preloadCsOperators } from "../ai/CsOperatorMesh.js";
import { Effects } from "../effects/Effects.js";
import { MatchManager } from "../modes/MatchManager.js";
import { buyForBot, defaultPistolForTeam } from "../modes/Economy.js";
export class Game {
  constructor(profile) {
    this.profile = profile;
    preloadCsOperators();
    this.random = Math.random;
    this.canvas = document.querySelector("#view");
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0xa2b8b8);
    this.scene.fog = new T.Fog(0xa2b8b8, 45, 180);
    this.camera = new T.PerspectiveCamera(
      90,
      innerWidth / innerHeight,
      0.08,
      260,
    );
    this.scene.add(this.camera);
    this.renderer = new T.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      powerPreference: "high-performance",
    });
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.setSize(innerWidth, innerHeight);
    this.hemi = new T.HemisphereLight(0xd9ecff, 0x293645, 2.2);
    this.scene.add(this.hemi);
    this.sun = new T.DirectionalLight(0xffd8a5, 2.8);
    this.sun.position.set(25, 60, 20);
    this.sun.shadow.camera.left = -55;
    this.sun.shadow.camera.right = 55;
    this.sun.shadow.camera.top = 55;
    this.sun.shadow.camera.bottom = -55;
    this.sun.shadow.camera.far = 150;
    this.sun.shadow.bias = -0.001;
    this.sun.shadow.normalBias = 0.08;
    this.scene.add(this.sun);
    this.input = new Input(this.canvas, profile);
    this.audio = new AudioEngine(profile);
    this.world = new Skybreak(this.scene, "de_dust2", { renderer: this.renderer });
    this.effects = new Effects(this);
    this.utility = new UtilityManager(this);
    this.flashBlind = 0;
    const sky = new T.Mesh(
      new T.SphereGeometry(450, 16, 8),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: {
          top: { value: new T.Color(0x294e78) },
          bottom: { value: new T.Color(0xd3c9ae) },
          spaceMode: { value: 0 },
          spaceColor: { value: new T.Color(0x030408) },
          nebulaColor: { value: new T.Color(0x1a2e59) },
          planetColor: { value: new T.Color(0x1f4d80) },
          rimColor: { value: new T.Color(0x73ccff) },
          starDensity: { value: 0.004 },
          sunDir: { value: new T.Vector3(0.55,0.65,0.52).normalize() },
          sunColor: { value: new T.Color(0xffffff) },
        },
        vertexShader:
          "varying vec3 vPos; void main(){ vPos=position; vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position=p.xyww; }",
        fragmentShader:
          `uniform vec3 top,bottom,spaceColor,nebulaColor,planetColor,rimColor,sunDir,sunColor;
uniform float spaceMode,starDensity;
varying vec3 vPos;
float hash3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
void main(){
  vec3 d=normalize(vPos);
  vec3 gradient=mix(bottom,top,clamp(d.y*1.5,0.,1.));
  vec3 col=spaceColor;
  vec3 p=d*320.;vec3 cell=floor(p);float h=hash3(cell);
  if(h<starDensity){float b=hash3(cell+7.);float r=length(fract(p)-.5);col+=vec3(.6+.4*b,.7+.3*b,1.)*(.3+2.*b*b)*smoothstep(.3,0.,r);}
  float su=max(dot(d,normalize(sunDir)),0.);col+=nebulaColor*pow(su,4.)*.8+sunColor*pow(su,400.)*6.;
  float horizon=d.y+.18;
  if(horizon<0.){col=mix(planetColor*.35,planetColor,clamp(-horizon*3.,0.,1.)*.4);col+=rimColor*exp(horizon*40.)*.8;}
  else col+=rimColor*exp(-horizon*25.)*.25;
  gl_FragColor=vec4(mix(gradient,col,spaceMode),1.);
  #include <colorspace_fragment>
}`,
      }),
    );
    sky.renderOrder = -1;
    sky.frustumCulled = false;
    this.scene.add(sky);
    this.sky = sky;
    this.applyWorldTheme();
    this.menuPreview = null;
    this.menuPreviewPos = new T.Vector3();
    this.menuPreviewLook = new T.Vector3();
    this.hitMeshes = [];
    this.actors = [];
    this.bots = [];
    this.time = 0;
    this.player = new Player(this);
    this.weapon = new Sniper(this);
    this.flow = new Flow(this);
    this.replay = new Replay(this);
    this.botGeometry = new T.BoxGeometry(1, 1, 1);
    this.visorMaterial = new T.MeshLambertMaterial({ color: 0x203546 });
    this.botGlow = new T.MeshBasicMaterial({ color: 0xa4f8ef });
    this.running = false;
    this.paused = false;
    this.photoMode = false;
    this.cheatMenuOpen = false;
    this.cheats = { speed: 1, jump: 1, flySpeed: 1, gravity: 1, cleanHud: false };
    this._preFlyState = null;
    this.fx = [];
    this.feed = [];
    this.hitAt = -10;
    this.flashAt = -10;
    this.hurtAt = -10;
    this.medalAt = -10;
    this.lastKiller = null;
    this.recentDeaths = [];
    this.fps = 60;
    this.frameMs = 0;
    this.avgFrameMs = 12;
    this.dynScale = 1.0;
    this.basePixelRatio = 1;
    this._dynAdjustAt = 0;
    this.renderSamples = [];
    for (let n = 0; n < 64; n++) {
      const geo = new T.BufferGeometry();
      geo.setAttribute(
        "position",
        new T.BufferAttribute(new Float32Array(6), 3),
      );
      const line = new T.Line(
        geo,
        new T.LineBasicMaterial({ color: 0xdfff77, transparent: true }),
      );
      line.visible = false;
      this.scene.add(line);
      this.fx.push({ line, life: 0 });
    }
    this.fxIndex = 0;
    const geo = new T.BufferGeometry();
    geo.setAttribute(
      "position",
      new T.BufferAttribute(new Float32Array(51), 3),
    );
    this.rope = new T.Line(geo, new T.LineBasicMaterial({ color: 0xdfff77 }));
    this.scene.add(this.rope);
    this.rope.visible = false;
    this.hook = new T.Mesh(
      new T.IcosahedronGeometry(0.085, 0),
      new T.MeshBasicMaterial({ color: 0x92f4ed }),
    );
    this.scene.add(this.hook);
    this.hook.visible = false;
    this.ropeStart = new T.Vector3();
    this.ropeEnd = new T.Vector3();
    this.applySettings();
    window.addEventListener("resize", () => this.resize());
    document.addEventListener("pointerlockchange", () => {
      if (
        !document.pointerLockElement &&
        this.running &&
        !this.paused &&
        !this.match.ended &&
        !this.cheatMenuOpen &&
        !this.ui?.buyMenuOpen &&
        performance.now() > (this._ignoreUnlockUntil || 0)
      )
        this.pause();
    });
    this.canvas.addEventListener("mousedown", () => {
      if (this.cheatMenuOpen && this.running && !this.paused && !this.match?.ended) {
        this.toggleCheatMenu(false);
        return;
      }
      if (
        this.running &&
        !this.paused &&
        !this.match?.ended &&
        !this.ui?.buyMenuOpen &&
        !document.pointerLockElement
      ) {
        this.input.lock();
      }
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && this.running) this.pause();
    });
    window.addEventListener("beforeunload", () => this.profile.flush());
    this.last = performance.now();
    this.lastRender = 0;
    this.accumulator = 0;
    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }
  resize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
  }
  applySettings() {
    const s = this.profile.data.settings;
    this.basePixelRatio =
      Math.min(devicePixelRatio, 1.15, Math.sqrt(1920 * 1080 / (innerWidth * innerHeight))) *
      s.renderScale;
    this.renderer.setPixelRatio(this.basePixelRatio * (this.dynScale || 1));
    const isHeavyDefusal = !!this.world?.isRealDefusalMap && this.world?.mapId !== "de_dust2";
    this.renderer.shadowMap.enabled = s.shadows !== "off" && !isHeavyDefusal;
    this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.sun.castShadow = this.renderer.shadowMap.enabled;
    if(this.world?.exactMapVisual){
      this.world.exactMapVisual.traverse(o=>{
        if(!o.isLight)return;
        o.castShadow=!!o.isDirectionalLight&&this.renderer.shadowMap.enabled;
      });
    }
    const size = s.shadows === "high" ? 1024 : 512;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
      this.sun.shadow.mapSize.set(size, size);
    }
    const isRealCs = !!this.world?.isRealCsCourse;
    const isDefMap = !!this.world?.isRealDefusalMap;
    const isMultiStage = isRealCs || this.world?.stageZones?.length > 0;
    this.camera.far = isRealCs ? 950 : isDefMap ? Math.min(s.drawDistance, 165) : (isMultiStage ? Math.max(260, s.drawDistance) : s.drawDistance);
    if (this.scene.fog?.isFog) {
      this.scene.fog.far = isRealCs ? 880 : isDefMap ? 145 : (isMultiStage ? Math.max(260, this.world.meta.fogFar ?? s.drawDistance * 0.88) : (this.world.meta.fogFar ?? s.drawDistance * 0.88));
      this.scene.fog.near = isRealCs ? 260 : isDefMap ? 35 : (this.world.meta.fogNear ?? s.drawDistance * 0.25);
    } else if (this.scene.fog?.isFogExp2) {
      this.scene.fog.density = isRealCs ? 0.00022 : (isMultiStage ? 0.0008 : (this.world.meta.fogDensity ?? 0.003));
    }
    if (this.world.stripes) this.world.stripes.visible = s.textures !== "low";
    const detailCount = s.textures === "high" ? 36 : s.textures === "medium" ? 28 : 18;
    this.world.decor.forEach((m) => {
      if (typeof m.count === "number") m.count = Math.min(m.userData.maxCount || 36, detailCount);
      m.visible = s.textures !== "low" || detailCount > 0;
    });
    this.camera.updateProjectionMatrix();
    this.world.setDebug(s.debug);
    document.body.classList.toggle("contrast", s.highContrast);
    document.body.classList.toggle("motion-reduced", s.reduceMotion);
    document.documentElement.style.setProperty("--ui-scale", s.uiScale);
    document.documentElement.style.setProperty("--cross", s.crosshairColor);
    document.documentElement.style.setProperty(
      "--enemy",
      s.colorblind === "none" ? "#f29a79" : "#ffbc36",
    );
    for (const b of this.bots) {
      if (b.training) {
        b.mat.color.set(0xdfff77);
      } else if (s.colorblind !== "none") {
        b.mat.color.set(s.colorblind === "tritanopia" ? 0xff729f : 0xffbc36);
      } else {
        b.applyTeamAppearance?.();
      }
    }
    this.resize();
  }
  applyWorldTheme() {
    const meta = this.world?.meta;
    if (!meta) return;
    this.scene.background.set(meta.fog);
    this.scene.fog = meta.fogDensity
      ? new T.FogExp2(meta.fog, meta.fogDensity)
      : new T.Fog(meta.fog, meta.fogNear ?? 45, meta.fogFar ?? 180);
    this.sun.color.set(meta.sun);
    this.sun.intensity = meta.embeddedSun ? 0 : (meta.sunIntensity ?? 2.8);
    if (this.hemi) {
      this.hemi.color.set(meta.hemiSky ?? 0xd9ecff);
      this.hemi.groundColor.set(meta.hemiGround ?? 0x293645);
      this.hemi.intensity = meta.hemiIntensity ?? 2.2;
    }
    this.renderer.toneMapping = meta.tone === "agx" ? T.AgXToneMapping : T.NoToneMapping;
    this.renderer.toneMappingExposure = meta.exposure ?? 1;
    this._applyMapEnv(meta);
    if (this.sky?.material?.uniforms) {
      const u=this.sky.material.uniforms;
      u.top.value.set(meta.skyTop);
      u.bottom.value.set(meta.skyBottom);
      u.spaceMode.value=meta.spaceSky?1:0;
      if(meta.spaceSky){
        u.spaceColor.value.set(meta.spaceSky.space);
        u.nebulaColor.value.set(meta.spaceSky.nebula);
        u.planetColor.value.set(meta.spaceSky.planet);
        u.rimColor.value.set(meta.spaceSky.rim);
        u.starDensity.value=meta.spaceSky.stars??.004;
        u.sunColor.value.set(meta.sun);
      }
    }
  }
  _applyMapEnv(meta) {
    if (!this.renderer || !meta?.id) return;
    if (this.profile?.data?.settings?.preset === "LOW") {
      this.scene.environment = null;
      return;
    }
    if (!this._envCache) this._envCache = new Map();
    let tex = this._envCache.get(meta.id);
    if (!tex) {
      try {
        const pmrem = this._pmrem || (this._pmrem = new T.PMREMGenerator(this.renderer));
        const envScene = new T.Scene();
        const skyMat = new T.MeshBasicMaterial({ color: meta.skyTop ?? 0x1c3d5e, side: T.BackSide });
        const skySphere = new T.Mesh(new T.SphereGeometry(20, 16, 12), skyMat);
        const horizRing = new T.Mesh(
          new T.CylinderGeometry(19.5, 19.5, 10, 16, 1, true),
          new T.MeshBasicMaterial({ color: meta.skyBottom ?? 0xc9c2ab, side: T.BackSide }),
        );
        const floorDisc = new T.Mesh(
          new T.CircleGeometry(19.5, 16),
          new T.MeshBasicMaterial({ color: meta.hemiGround ?? 0x293645, side: T.DoubleSide }),
        );
        floorDisc.rotation.x = -Math.PI / 2;
        floorDisc.position.y = -4;
        const sunDisc = new T.Mesh(
          new T.SphereGeometry(2.8, 10, 8),
          new T.MeshBasicMaterial({ color: meta.sun ?? 0xffd8a5 }),
        );
        sunDisc.position.set(10, 12, -8);
        envScene.add(skySphere, horizRing, floorDisc, sunDisc);
        tex = pmrem.fromScene(envScene, 0.04).texture;
        skySphere.geometry.dispose(); skyMat.dispose();
        horizRing.geometry.dispose(); horizRing.material.dispose();
        floorDisc.geometry.dispose(); floorDisc.material.dispose();
        sunDisc.geometry.dispose(); sunDisc.material.dispose();
        this._envCache.set(meta.id, tex);
      } catch {
        tex = null;
      }
    }
    this.scene.environment = tex || null;
    if ("environmentIntensity" in this.scene) this.scene.environmentIntensity = 0.55;
  }
  syncWorldLighting(world) {
    if(world!==this.world||!world?.meta?.embeddedSun||!world.exactMapVisual)return;
    let directional=null;
    world.exactMapVisual.traverse(o=>{if(!directional&&o.isDirectionalLight)directional=o;});
    if(directional&&this.sky?.material?.uniforms?.sunDir){
      directional.updateMatrixWorld(true);
      const q=directional.getWorldQuaternion(new T.Quaternion());
      const dir=new T.Vector3(0,0,-1).applyQuaternion(q).normalize();
      this.sky.material.uniforms.sunDir.value.copy(dir);
      this.sky.material.uniforms.sunColor.value.copy(directional.color).multiplyScalar(Math.min(2,directional.intensity||1));
    }
  }
  loadMap(mapId) {
    if (this.world?.id === mapId) return this.world.ready || Promise.resolve(this.world);
    this.world?.dispose?.();
    const world=this.world = new Skybreak(this.scene, mapId, { renderer: this.renderer });
    this.applyWorldTheme();
    this.applySettings();
    const ready=(world.ready||Promise.resolve(world)).then(result=>{
      if(this.world===world){
        // Exact GLBs finish asynchronously; re-apply the preset once their
        // lights/materials exist, then sync the procedural sky to their sun.
        this.applySettings();
        this.syncWorldLighting(world);
      }
      return result;
    });
    world.ready=ready;
    return ready;
  }
  async setMenuPreview(mapId) {
    if (this.running || this._startingMatch) return;
    const world=await this.loadMap(mapId);
    if(world!==this.world || this.running || this._startingMatch)return;
    const preview=world.preview||world.meta.preview||{pos:[24,11,28],look:[0,4,0]};
    this.menuPreview={mapId:world.id};
    this.menuPreviewPos.set(...preview.pos);
    this.menuPreviewLook.set(...preview.look);
  }
  async start(options) {
    const rawResumeStage = options?.resumeStage || this._pendingResumeStage || null;
    this._pendingResumeStage = null;
    this._startingMatch = true;
    this.running = false;
    this.paused = false;
    this.photoMode = false;
    this.cheatMenuOpen = false;
    this.cheats.cleanHud = false;
    this._preFlyState = null;
    this.ui?.hideCheatMenu?.();
    this.ui?.stopHomeTimers?.();
    options = normalizeOptions({...options, weapon: options.weapon || this.profile.data.weapon});
    if (rawResumeStage) options.resumeStage = rawResumeStage;
    this.profile.data.weapon = options.weapon;
    this.random = seededRandom(options.seed);
    this.replay.stop(false);
    this.replay.reset(); this.flow.reset();
    this.ui.garage?.dispose();
    this.audio.start();
    this.clearBots();
    await this.loadMap(options.map);
    this.feed = [];
    this.recentDeaths = [];
    this.lastKiller = null;
    this.time = 0;
    this.flashBlind = 0;
    this.utility?.clear();
    this.effects.clear();
    this.hitAt = this.hurtAt = this.flashAt = this.medalAt = -10;
    for (const f of this.fx) {
      f.life = 0;
      f.line.visible = false;
    }
    this.player.kills = this.player.deaths = 0;
    this.match = new MatchManager(this, options);
    this.actors = [this.player];
    this.player.reset(this.world.safeSpawn([]));
    this.player.yaw = this.world.spawnYaw;
    this.player.pitch = 0;
    this.weapon.reset();
    this.prepareRound();
    this._startingMatch = false;
    this.running = true;
    this.paused = false;
    this.accumulator = 0;
    this.applySettings();
    this.ui.hide();
    this.audio.environment(true);
    const locked = await this.input.lock();
    this.input.activeNoLock = !locked;
  }
  isAlly(a, b) {
    if (!a || !b) return false;
    if (a === b) return true;
    return !!(this.match?.defusal && a.team && b.team && a.team === b.team);
  }
  prepareRound() {
    const m=this.match;
    this.clearBots(); this.actors=[this.player];
    this.player.kills=this.player.deaths=0;
    this.flow.reset(); this.feed=[]; this.lastKiller=null;
    this.effects.clear(); this.utility?.clear(); this.hitAt=this.hurtAt=this.medalAt=-10;
    this.flashBlind = 0;

    if (isDefusal(m)) {
      const pTeam = m.options.team || "t";
      const eTeam = pTeam === "t" ? "ct" : "t";
      const startCash = m.options.modifier === "overdrive" ? 16000 : (m.rules.startMoney || 800);
      this.player.team = pTeam;
      this.player.money = startCash;
      this.player.armor = m.rules.freeArmor ? 100 : 0;
      this.player.helmet = !!m.rules.freeArmor;
      this.player.hasDefuseKit = !!(m.rules.freeArmor && pTeam === "ct");
      this.player.hasC4 = false;

      // 4 Allied Bots + 5 Enemy Bots = authentic 5v5
      for (let i = 0; i < 4; i++) {
        const b = this.addBot(false, pTeam);
        b.money = startCash;
      }
      for (let i = 0; i < 5; i++) {
        const b = this.addBot(false, eTeam);
        b.money = startCash;
      }
      this.weapon.reset(false);
      this.prepareDefusalRound(1);
      return;
    }

    this.player.reset(this.world.safeSpawn([])); this.player.yaw=this.world.spawnYaw;this.player.pitch=0;
    this.weapon.reset(false);
    let count=isCourse(m)?0:isTargets(m)?this.world.trainingTargets.length:m.options.bots;
    for(let i=0;i<count;i++)this.addBot(isTargets(m), i % 2 === 0 ? "ct" : "t");
    if(isTargets(m)){
      this.player.reset(this.world.trainingSpawn.clone());this.player.yaw=this.world.trainingYaw;
      this.bots.forEach((b,i)=>{b.basePos=this.world.trainingTargets[i%this.world.trainingTargets.length].clone();b.reset(b.basePos);});
    }
    if(isCourse(m)){
      const res = m.options?.resumeStage;
      if (res && this.world.isRealCsCourse && res.stage > 0) {
        const stIdx = Math.min(res.stage | 0, Math.max(0, (this.world.csStages?.length || 1) - 1));
        const st = this.world.csStages?.[stIdx];
        const dest = st?.dest?.clone?.() || (Array.isArray(res.dest) ? new T.Vector3(...res.dest) : this.world.courseSpawn.clone());
        m.currentStage = stIdx;
        this.player.reset(dest);
        this.player.yaw = st?.yaw ?? res.yaw ?? this.world.courseYaw;
      } else {
        this.player.reset(this.world.courseSpawn.clone());
        this.player.yaw=this.world.courseYaw;
      }
    }
  }
  prepareDefusalRound(roundNum = 1) {
    const m = this.match;
    const w = this.world;
    this.utility?.clear();
    this.effects.clear();
    this.recentDeaths = [];
    this.flashBlind = 0;

    const tSpawns = w.teamSpawns?.t || [];
    const ctSpawns = w.teamSpawns?.ct || [];
    let tIdx = 0, ctIdx = 0;

    for (const a of this.actors) {
      a.hasC4 = false;
      const list = a.team === "ct" ? ctSpawns : tSpawns;
      const idx = a.team === "ct" ? ctIdx++ : tIdx++;
      const sp = list[idx % Math.max(1, list.length)];
      const spawnPos = sp ? sp.pos.clone() : w.safeSpawn([], [], a.team);
      const spawnYaw = sp?.yaw ?? w.spawnYaw ?? 0;

      if (a.isPlayer) {
        a.reset(spawnPos);
        a.yaw = spawnYaw;
        a.pitch = 0;
        if (m.rules.freeArmor) {
          a.armor = 100;
          a.helmet = true;
          if (a.team === "ct") a.hasDefuseKit = true;
        }
        this.weapon.reset(roundNum > 1);
      } else {
        buyForBot(a, a.team, roundNum, m.rules);
        a.reset(spawnPos, spawnYaw);
      }
    }

    // Assign C4 to one Terrorist (give to player on Round 1 or rotate across T bots)
    const terrorists = this.actors.filter((a) => a.team === "t");
    if (terrorists.length) {
      const carrier = roundNum === 1 && this.player.team === "t"
        ? this.player
        : terrorists[(roundNum - 1) % terrorists.length];
      carrier.hasC4 = true;
      if (carrier.isPlayer) this.weapon.syncSlotInventory?.();
    }
    this.audio.play("respawn", 0.55);
  }
  spawnWave() {
    this.clearBots();this.actors=[this.player];
    this.match.difficulty=Math.min(5,this.match.options.difficulty+Math.floor((this.match.wave-1)/3));
    for(let i=0;i<Math.min(12,2+this.match.wave);i++)this.addBot();
    this.toast(`ONDA ${this.match.wave} · ${this.bots.length} INIMIGOS`);
  }
  addBot(training = false, team = "t") {
    if (this.bots.length >= CONFIG.BOT_LIMIT) return;
    const b = new Bot(this, this.bots.length, this.match.difficulty, training, team);
    this.bots.push(b);
    this.actors.push(b);
    return b;
  }
  removeBot() {
    const b = this.bots.pop();
    if (b) {
      b.dispose();
      this.actors = this.actors.filter((a) => a !== b);
    }
  }
  clearBots() {
    for (const b of this.bots) b.dispose();
    this.bots = [];
    this.actors = [];
  }
  respawn(a) {
    if (a.training) {
      a.reset(a.basePos);
      return;
    }
    a.reset(
      this.world.safeSpawn(
        this.actors.filter((b) => b !== a),
        this.recentDeaths,
      ),
    );
    if (a.isPlayer) {
      this.weapon.reset();
      if (this.world.isRealCsCourse) {
        const st = this.world.csStages?.[this.match?.currentStage || 0] || this.world.csStages?.[0];
        if (st?.dest) this.player.pos.copy(st.dest);
        this.player.yaw = st?.yaw ?? this.world.courseYaw ?? 0;
      }
      this.player.pitch = 0;
      this.player.spawnAt = this.time;
      this.audio.play("respawn", 0.6);
    }
  }
  damage(target, amount, killer, zone, distance, weaponId = null) {
    if (this.match.phase === "countdown" || this.match.phase === "freeze" || this.match.ended) return;
    const rules = getModeRules(this.match?.mode);
    if (target.isPlayer && zone === "fall" && rules.noFallDamage) return;
    if (!target.alive || (target.spawnProtection > 0 && !["fall", "void", "water", "bomb"].includes(zone)))
      return;
    if (killer && killer !== target && this.isAlly(killer, target) && !["bomb", "fire"].includes(zone)) {
      return;
    }

    let finalDmg = amount;
    if (target.armor > 0 && !["legs", "fall", "void", "water", "fire", "bomb"].includes(zone)) {
      const helmetProtects = zone === "head" ? !!target.helmet : true;
      if (helmetProtects) {
        const pen = weaponId && WEAPONS[weaponId] ? (WEAPONS[weaponId].armorPen ?? 0.7) : 0.7;
        const mitigated = amount * pen;
        const armorUsed = (amount - mitigated) * 0.5;
        target.armor = Math.max(0, Math.round((target.armor - armorUsed) * 10) / 10);
        finalDmg = mitigated;
      }
    }

    target.hp -= finalDmg;
    if (target.isPlayer) {
      this.hurtAt = this.time;
      this.audio.play("hurt");
      target.hurtKick = 0.07;
      target.lastHurt = this.time;
      if (killer) {
        this.damageAngle =
          Math.atan2(killer.pos.x - target.pos.x, killer.pos.z - target.pos.z) +
          target.yaw +
          Math.PI;
      }
    } else {
      target.hitPulse = 1;
      target.lastAttacker = killer;
      target.thinkSoon = true;
      if (target.skill) {
        target.skill.aimGain = Math.min(0.32, (target.skill.aimGain || 0) + 0.03);
        target.skill.reactGain = Math.min(0.18, (target.skill.reactGain || 0) + 0.015);
      }
      if (this.aiAdaptive?.[target.team]) {
        this.aiAdaptive[target.team].aim = Math.min(0.16, this.aiAdaptive[target.team].aim + 0.008);
        this.aiAdaptive[target.team].react = Math.min(0.08, this.aiAdaptive[target.team].react + 0.005);
      }
      if (killer && this.aiAdaptive) {
        this.aiAdaptive.lastContact = { pos: killer.pos.clone(), at: this.time, team: killer.team };
      }
    }
    if (target.hp > 0) return;
    target.hp = 0;
    target.alive = false;
    target.deaths++;
    if (killer && killer !== target && !this.isAlly(killer, target)) {
      killer.kills++;
      killer.roundKills = (killer.roundKills || 0) + 1;
      if (zone === "head") killer.roundHeadshots = (killer.roundHeadshots || 0) + 1;
    }

    if (target.hasC4) {
      target.hasC4 = false;
      this.utility?.dropC4(target.pos);
    }

    if (target.isPlayer) {
      if (this.weapon.slots?.[1]) {
        const d = this.weapon.slots[1];
        this.utility?.dropWeapon(d.id, d.ammo, d.reserve, target.pos, new T.Vector3());
        this.weapon.slots[1] = null;
      }
      this.weapon.slots[2] = {
        id: defaultPistolForTeam(target.team),
        ammo: WEAPONS[defaultPistolForTeam(target.team)].mag,
        reserve: WEAPONS[defaultPistolForTeam(target.team)].reserve,
      };
      this.weapon.grenades = [];
      target.armor = 0;
      target.helmet = false;
      target.hasDefuseKit = false;
      this.ui?.closeBuyMenu?.();

      target.anchor = null;
      target.grappleState = "idle";
      target.deathTimer = rules.respawn;
      this.lastKiller = killer;
      target.deathAt = this.time;
      target.deathFrom = this.camera.position.clone();
      target.deathLook = killer
        ? killer.pos.clone().add(new T.Vector3(0, 1.2, 0))
        : target.pos.clone().add(this.camera.getWorldDirection(new T.Vector3()).multiplyScalar(8));
      this.audio.play("death");
      const killerWepName = killer
        ? WEAPONS[weaponId || killer.weapon]?.name || weaponId?.toUpperCase() || "RIFLE"
        : zone === "bomb" ? "C4" : zone === "fire" ? "FOGO" : "QUEDA";
      this.deathInfo = {
        killer: killer?.name || this.world.meta.name,
        weapon: killerWepName,
        distance,
        zone,
      };
    } else {
      if (target.primary && WEAPONS[target.primary]) {
        const sp = WEAPONS[target.primary];
        this.utility?.dropWeapon(target.primary, target.ammo || sp.mag, sp.reserve, target.pos, new T.Vector3());
      }
      target.primary = null;
      target.armor = 0;
      target.helmet = false;
      target.hasDefuseKit = false;
      target.grenades = [];

      target.deathZone = zone;
      this.effects.eliminate(target.pos.clone().add(new T.Vector3(0, 1, 0)), zone === "head");
      target.deathAt = this.time;
      target.deathYaw = target.group.rotation.y;
      target.deathDirection = killer
        ? target.pos.clone().sub(killer.pos).setY(0).normalize()
        : new T.Vector3(0, 0, 1);
      target.windup = 0;
      target.laser.visible = false;
      this.effects.burst(target.pos.clone().add(new T.Vector3(0, 1, 0)), 0x7ee4e0, 24, 5, 0.6);
      target.respawnAt = this.time + (target.training ? 0.65 : rules.respawn);
    }
    this.recentDeaths.push(target.pos.clone());
    if (this.recentDeaths.length > 6) this.recentDeaths.shift();
    const wepLabel = killer?.isPlayer
      ? (weaponId ? WEAPONS[weaponId]?.name || weaponId.toUpperCase() : (this.weapon.melee ? this.weapon.knife.spec.name : this.weapon.spec.name))
      : killer
        ? WEAPONS[weaponId || killer.weapon]?.name || "RIFLE"
        : zone === "bomb" ? "C4" : zone === "fire" ? "MOLOTOV" : "QUEDA";
    this.feed.unshift({
      killer: killer?.name || this.world.meta.name,
      killerTeam: killer?.team || "n",
      victim: target.name,
      victimTeam: target.team || "n",
      wep: wepLabel,
      hs: zone === "head",
      text:
        (killer?.name || this.world.meta.name) +
        "  [" + wepLabel + "]  " +
        target.name +
        (zone === "head" ? "  ◆ HS" : ""),
      at: this.time,
    });
    this.feed = this.feed.slice(0, 5);
    this.match.onKill(target, killer, zone, distance, weaponId);
  }
  effect(start, end, color) {
    const s = this.profile.data.settings;
    if (!s.effects || !s.particles) return;
    const f = this.fx[this.fxIndex++ % Math.min(64, s.particles)];
    f.life = 0.13;
    f.line.visible = true;
    f.line.material.color.set(color);
    const arr = f.line.geometry.attributes.position;
    arr.setXYZ(0, start.x, start.y, start.z);
    arr.setXYZ(1, end.x, end.y, end.z);
    arr.needsUpdate = true;
    f.line.geometry.computeBoundingSphere();
  }
  action(name) {
    if (!this.match) return;
    this.match.actions.add(name);
    this.flow.action(name);
    if (this.match.actions.size >= 6 && !this.profile.data.tutorial) {
      this.profile.data.tutorial = true;
      this.profile.save();
    }
  }
  pause(message = "") {
    if (!this.running || this.match.ended) return;
    this.cheatMenuOpen = false;
    this.ui?.hideCheatMenu?.();
    this.paused = true;
    this.input.activeNoLock = false;
    this.input.clear();
    document.exitPointerLock?.();
    this.audio.environment(false);
    this.ui.pause(message);
  }
  async resume() {
    this.audio.start();
    const locked = await this.input.lock();
    this.input.activeNoLock = !locked;
    this.paused = false;
    this.ui.hide();
    this.audio.environment(true);
    if (!locked) {
      this.toast("Mouse livre: segure clique para olhar ao redor.");
    }
  }
  setCheatFly(enabled) {
    this.player.freeFly = !!enabled;
    if (this.player.freeFly) {
      this.player.ads = false;
      this.rope.visible = false;
      this.hook.visible = false;
    } else {
      this.player.vel.set(0, 0, 0);
    }
  }
  setCheatCleanHud(enabled) {
    this.cheats.cleanHud = !!enabled;
    this.photoMode = this.cheats.cleanHud;
    if (this.photoMode) {
      this.ui.h.hidden = true;
      this.weapon.group.visible = false;
      this.weapon.flash.visible = false;
      this.weapon.knife.group.visible = false;
      this.rope.visible = false;
      this.hook.visible = false;
    } else if (this.running && !this.paused) {
      this.ui.h.hidden = false;
    }
  }
  toggleCheatMenu(force) {
    if (!this.running || this.paused || this.match?.ended) return;
    const next = typeof force === "boolean" ? force : !this.cheatMenuOpen;
    this.cheatMenuOpen = next;
    if (this.cheatMenuOpen) {
      this.input.clear();
      document.exitPointerLock?.();
      this.ui.showCheatMenu();
    } else {
      this.ui.hideCheatMenu();
      this.input.lock();
    }
  }
  togglePhotoMode() {
    this.toggleCheatMenu();
  }
  menu() {
    this._startingMatch = false;
    this.cheatMenuOpen = false;
    this.cheats.cleanHud = false;
    this.photoMode = false;
    this._preFlyState = null;
    this.player.freeFly = false;
    this.input.activeNoLock = false;
    this.ui?.hideCheatMenu?.();
    this.replay.stop(false); this.flow.reset(); this.weapon.knife.group.visible=false;
    this.running = false;
    this.paused = false;
    this.photoMode = false;
    this._preFlyState = null;
    this.match = null;
    this.ui.h.hidden = true;
    this.audio.environment(false);
    document.exitPointerLock?.();
    this.rope.visible = false;
    this.hook.visible = false;
    this.effects.clear();
    this.weapon.group.visible = false;
    this.world.rings?.forEach((r) => (r.visible = false));
    this.clearBots();
    this.ui.home();
  }
  showResult() {
    this.replay.commit();
    this.paused = true;
    this.running = false;
    document.exitPointerLock?.();
    this.audio.environment(false);
    this.ui.result();
  }
  toast(msg) {
    if(this.match&&!this.match.ended)return;
    if(this.running&&!this.paused)return;
    const el = document.querySelector("#toast");
    el.textContent = msg;
    el.classList.add("on");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.remove("on"), 3200);
  }
  loop(now) {
    requestAnimationFrame(this.loop);
    const dt = Math.min(0.08, (now - this.last) / 1000);
    this.last = now;
    if (this.replay.playing) {
      this.replay.tick(dt);
    } else if (this.running && !this.paused && !this.match.ended) {
      if (this.ui?.buyMenuOpen && (this.input.tap("pause") || this.input.tapKey("Escape"))) {
        this.ui.closeBuyMenu();
        this.input.end();
        return;
      }
      if (this.input.tap("pause")) {
        this.pause();
        this.input.end();
        return;
      }
      if (this.input.tap("buy") && this.match?.defusal) {
        this.ui?.toggleBuyMenu?.();
        this.input.end();
        return;
      }
      if (this.input.tap("photoMode")) {
        this.togglePhotoMode();
      }
      this.flashBlind = Math.max(0, (this.flashBlind || 0) - dt * 0.48);
      this.time += dt;
      if (this.match.phase !== "countdown") {
        if (this.world?.isRealCsCourse) {
          // Exact 100-tick fixed-timestep CS:S / CS:GO server simulation (10ms per tick)
          // Guarantees 100% identical AirAccelerate, Surf ramp feel, and Bhop timing on 60/120/144/240Hz monitors!
          const CS_TICK = 1 / 100;
          this.player.applyLook?.();
          this.accumulator = Math.min(CS_TICK * 5, (this.accumulator || 0) + dt);
          let ranTick = false;
          while (this.accumulator >= CS_TICK) {
            this.accumulator -= CS_TICK;
            this.player.update(CS_TICK);
            this.match.update(CS_TICK);
            if (!ranTick) {
              this.weapon.update(dt);
              ranTick = true;
            }
            this.input.dx = 0;
            this.input.dy = 0;
            this.input.pressed.clear();
          }
          if (!ranTick) {
            this.weapon.update(dt);
            this.player.syncCamera?.(dt);
          }
        } else {
          // Framerate-independent physics substeps (<= 1/90s, max 3) for combat/defusal maps
          const subSteps = Math.max(1, Math.min(3, Math.ceil(dt * 90)));
          const subDt = dt / subSteps;
          for (let sIdx = 0; sIdx < subSteps; sIdx++) {
            this.player.update(subDt);
            if (sIdx === 0) {
              this.weapon.update(dt);
              this.match.update(subDt);
              this.input.dx = 0;
              this.input.dy = 0;
              this.input.pressed.clear();
            } else {
              this.match.update(subDt);
            }
          }
        }
        for (const b of this.bots) b.update(dt);
        this.world.physics.resolveActorCollisions(this.actors);
        for (const b of this.bots) {
          if (b.alive) b.group.position.copy(b.pos);
        }
        this.utility?.update(dt);
      } else {
        this.match.update(dt);
      }
      this.flow.update(dt);
      this.replay.update(dt);
      this.effects.update(dt);
      this.world.update(this.time, this.profile.data.settings, dt);
      this.rope.visible = this.hook.visible =
        !this.photoMode && this.player.alive && this.player.grappleState !== "idle";
      if (this.rope.visible) {
        const p = this.player,
          arr = this.rope.geometry.attributes.position,
          age = this.time - p.grappleStarted;
        this.ropeStart.copy(p.pos);
        this.ropeStart.y += 1.25;
        this.ropeStart.x -= Math.cos(p.yaw) * 0.2;
        this.ropeStart.z += Math.sin(p.yaw) * 0.2;
        this.ropeEnd.copy(p.hookPosition);
        for (let k = 0; k <= 16; k++) {
          const t = k / 16,
            slack = Math.sin(Math.PI * t) * Math.max(0.01, 0.32 - age * 0.7);
          arr.setXYZ(
            k,
            this.ropeStart.x + (this.ropeEnd.x - this.ropeStart.x) * t,
            this.ropeStart.y + (this.ropeEnd.y - this.ropeStart.y) * t - slack,
            this.ropeStart.z + (this.ropeEnd.z - this.ropeStart.z) * t,
          );
        }
        arr.needsUpdate = true;
        this.rope.geometry.computeBoundingSphere();
        this.hook.position.copy(this.ropeEnd);
        this.hook.rotation.y += dt * 8;
      }
      for (const f of this.fx)
        if (f.life > 0) {
          f.life -= dt;
          f.line.visible = f.life > 0;
          f.line.material.opacity = Math.max(0, f.life / 0.13);
        }
      if (!this.match.ended && !this.paused && !this.photoMode) this.ui.hud();
      else if (this.photoMode) this.ui.h.hidden = true;
      this.input.end();
    } else if (!this.running) {
      if(this.menuPreview){
        const drift=Math.sin(now*.00022)*.85;
        this.camera.position.copy(this.menuPreviewPos);
        this.camera.position.x+=drift;
        this.camera.lookAt(this.menuPreviewLook);
      }else{
        const t = now * 0.000035;
        this.camera.position.set(Math.sin(t) * 53, 26, Math.cos(t) * 53);
        this.camera.lookAt(0, 7, 0);
      }
      this.camera.fov = 65;
      this.camera.updateProjectionMatrix();
      this.weapon.group.visible = false;
      this.weapon.knife.group.visible = false;
      this.flow.ghost.visible = false;
      this.world.update(now * 0.001, this.profile.data.settings);
      this.input.end();
    }
    const cap = this.profile.data.settings.fpsCap;
    if (now - this.lastRender >= 1000 / cap - 1) {
      const start = performance.now();
      this.renderer.render(this.scene, this.camera);
      this.frameMs = performance.now() - start;
      this.avgFrameMs = (this.avgFrameMs || 12) * 0.85 + this.frameMs * 0.15;
      this.fps =
        this.fps * 0.93 +
        Math.min(240, 1000 / Math.max(1, now - this.lastRender)) * 0.07;
      this.lastRender = now;
      if (this.renderSamples.length < 120)
        this.renderSamples.push(this.frameMs);

      // Dynamic resolution & shadow guard to keep >= 50 FPS on every map/situation
      if (this.running && !this.paused && now - (this._dynAdjustAt || 0) > 250) {
        this._dynAdjustAt = now;
        if (this.avgFrameMs > 18.0) {
          if (this.renderer.shadowMap.enabled && this.avgFrameMs > 19.2) {
            this.renderer.shadowMap.enabled = false;
            this.sun.castShadow = false;
          }
          const next = Math.max(0.55, +(this.dynScale - 0.07).toFixed(2));
          if (next !== this.dynScale) {
            this.dynScale = next;
            this.renderer.setPixelRatio((this.basePixelRatio || 1) * this.dynScale);
          }
        } else if (this.avgFrameMs < 12.5 && this.dynScale < 1.0) {
          const next = Math.min(1.0, +(this.dynScale + 0.03).toFixed(2));
          if (next !== this.dynScale) {
            this.dynScale = next;
            this.renderer.setPixelRatio((this.basePixelRatio || 1) * this.dynScale);
          }
        }
      }
    }
  }
  benchmark() {
    const mem = navigator.deviceMemory || 4,
      max = this.renderer.capabilities.maxTextureSize;
    const avg = this.renderSamples.length
      ? this.renderSamples.reduce((a, b) => a + b) / this.renderSamples.length
      : 20;
    return mem <= 4 || max < 8192 || avg > 20
      ? "LOW"
      : mem >= 8 && avg < 9
        ? "HIGH"
        : "MEDIUM";
  }
}
