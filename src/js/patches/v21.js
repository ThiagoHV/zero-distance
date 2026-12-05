import * as T from "../../vendor/three.module.js";
import { CONFIG as C, WEAPONS, DIFFICULTIES } from "../config.js";
import { Player } from "../player/Player.js";
import { Flow } from "../systems/Flow.js";
import { Sniper } from "../weapons/Sniper.js";
import { Knife } from "../weapons/Knife.js";
import { Bot } from "../ai/Bot.js";
import { Effects } from "../effects/Effects.js";
import { AudioEngine } from "../core/Audio.js";
import { Game } from "../core/Game.js";
import { Replay } from "../systems/Replay.js";

const playerReset=Player.prototype.reset;
Player.prototype.reset=function(pos){playerReset.call(this,pos);this.grappleReleaseUntil=-10;};
Player.prototype.retractGrapple=function(){
  if(this.grappleState==="idle"||this.grappleState==="retracting")return;
  if(this.anchor){
    const speed=Math.hypot(this.vel.x,this.vel.z);
    this.momentumUntil=this.game.time+0.9;
    this.grappleReleaseUntil=this.game.time+0.45;
    if(speed>9){this.vel.x*=1.06;this.vel.z*=1.06;}
    this.vel.y=Math.max(this.vel.y,1.5);
  }
  this.anchor=null;this.grappleState="retracting";this.grappleCD=C.GRAPPLE_COOLDOWN;
};
Player.prototype.updateGrapple=function(dt){
  const g=this.game,held=g.input.held("grapple"),pressed=held&&!this.grappleHeld;
  this.grappleHeld=held;
  g.grappleReady=this.grappleState==="idle"&&this.grappleCD<=0&&!!g.world.cast(this.eye,this.pull,C.GRAPPLE_RANGE);
  if(!held)this.retractGrapple();
  if(pressed&&this.grappleState==="idle"&&this.grappleCD<=0){
    this.grappleState="flying";this.hookPosition.copy(this.eye);this.hookDirection.copy(this.pull).normalize();
    this.hookTravel=0;this.grappleStarted=g.time;g.audio.play("grapple");
  }
  if(this.grappleState==="flying"){
    const travel=Math.min(C.GRAPPLE_LAUNCH_SPEED*dt,C.GRAPPLE_RANGE-this.hookTravel);
    const hit=g.world.cast(this.hookPosition,this.hookDirection,travel);
    if(hit){
      this.hookPosition.copy(hit.point);this.anchor=hit.point.clone();this.grappleState="attached";
      this.ropeLength=Math.max(1.8,this.eye.distanceTo(this.anchor)*0.82);
      g.effects.burst(hit.point,0x9af9ea,8,2,0.3,3);g.action("grapple");
    }else{
      this.hookPosition.addScaledVector(this.hookDirection,travel);this.hookTravel+=travel;
      if(this.hookTravel>=C.GRAPPLE_RANGE)this.retractGrapple();
    }
  }
  if(this.grappleState==="attached"){
    this.pull.subVectors(this.anchor,this.eye);
    const dist=this.pull.length(),reel=C.GRAPPLE_REEL_SPEED*(g.input.held("sprint")?1.2:0.72);
    this.ropeLength=Math.max(1.8,this.ropeLength-dt*reel);this.pull.normalize();
    const stretch=Math.max(0,dist-this.ropeLength),radial=this.vel.dot(this.pull);
    const tension=stretch>0?Math.max(0,Math.min(C.GRAPPLE_FORCE*1.5,stretch*C.GRAPPLE_STIFFNESS-radial*C.GRAPPLE_DAMPING)):0;
    this.vel.addScaledVector(this.pull,tension*dt);
    if(this.wish.lengthSq()>0.001){
      this.hookDirection.copy(this.wish).addScaledVector(this.pull,-this.wish.dot(this.pull));
      if(this.hookDirection.lengthSq()>0.001)this.vel.addScaledVector(this.hookDirection.normalize(),8.5*dt);
    }
    this.vel.y+=Math.max(0,this.pull.y)*2.6*dt;this.lastGrapple=g.time;
  }
  if(this.grappleState==="retracting"){
    this.pull.subVectors(this.eye,this.hookPosition);
    const dist=this.pull.length(),travel=C.GRAPPLE_RETRACT_SPEED*dt;
    if(dist<=travel){this.hookPosition.copy(this.eye);this.grappleState="idle";}
    else this.hookPosition.addScaledVector(this.pull,travel/dist);
  }
};

Flow.prototype.reset=function(){this.moves=[];this.lastAction="";this.lastActionAt=-10;this.until=-10;this.combo=0;this.trailClock=0;this.ghostIndex=0;this.ghost.visible=false;};
Flow.prototype.action=function(name){
  if(!["jump","dash","grapple","glide"].includes(name))return;
  const now=this.g.time;if(name===this.lastAction&&now-this.lastActionAt<0.45)return;
  const chained=this.lastAction&&name!==this.lastAction&&now-this.lastActionAt<=1.35;
  this.combo=chained?Math.min(8,this.combo+1):1;this.lastAction=name;this.lastActionAt=now;
  this.moves.push({name,at:now});this.moves=this.moves.filter(m=>now-m.at<4).slice(-5);this.until=now+2.1;
  if(this.combo>=3)this.g.audio.play("ui",0.12+Math.min(0.1,this.combo*0.015));
};
const flowUpdate=Flow.prototype.update;
Flow.prototype.update=function(dt){
  if(this.g.time>this.until){this.combo=0;this.moves=[];}
  flowUpdate.call(this,dt);
};

function box(w,p,x,y,z,sx,sy,sz,mat=w.dark){const m=new T.Mesh(w.boxGeo,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);p.add(m);return m;}
function cyl(w,p,x,y,z,r,len,mat=w.dark){const m=new T.Mesh(w.cylGeo,mat);m.position.set(x,y,z);m.rotation.x=Math.PI/2;m.scale.set(r,len,r);p.add(m);return m;}
function variants(w){
  if(w._v21Variants)return;
  w._v21Variants={};
  const make=id=>{const v=new T.Group();v.name="v21-"+id;w._v21Variants[id]=v;w.rig.add(v);return v;};
  let v=make("scout");box(w,v,-.09,.015,-.72,.04,.065,.46,w.material);box(w,v,.09,.015,-.72,.04,.065,.46,w.material);box(w,v,0,.13,-.08,.035,.035,.16,w.glow);
  v=make("ranger");box(w,v,-.12,-.03,.18,.045,.13,.28,w.material);box(w,v,.12,-.03,.18,.045,.13,.28,w.material);box(w,v,0,.19,-.28,.12,.018,.32,w.steel);
  v=make("titan");box(w,v,0,-.03,-.68,.22,.16,.4,w.material);box(w,v,0,-.01,.29,.21,.23,.14,w.dark);box(w,v,0,.015,-1.2,.16,.12,.09,w.dark);box(w,v,.08,.015,-1.2,.025,.18,.18,w.steel);box(w,v,-.08,.015,-1.2,.025,.18,.18,w.steel);
  v=make("viper");box(w,v,0,-.11,-.43,.17,.18,.2,w.material);box(w,v,.13,-.04,-.32,.09,.09,.27,w.dark);box(w,v,0,.135,-.36,.09,.025,.16,w.glow);
  v=make("spectre");cyl(w,v,0,.16,-.28,.036,.62,w.dark);cyl(w,v,0,.16,-.61,.052,.055,w.steel);cyl(w,v,0,.16,.05,.052,.055,w.steel);box(w,v,0,.205,-.28,.015,.035,.52,w.glow);
  v=make("rail");box(w,v,.13,.015,-.78,.07,.09,.75,w.steel);box(w,v,-.13,.015,-.78,.07,.09,.75,w.steel);
  for(let z=-.58;z>=-1.08;z-=.1){const c=new T.Mesh(new T.TorusGeometry(.082,.009,5,12),w.glow);c.position.set(0,.015,z);v.add(c);}
  box(w,v,0,-.17,-.28,.19,.25,.24,w.dark);
}
const sniperReset=Sniper.prototype.reset;
Sniper.prototype.reset=function(){sniperReset.call(this);variants(this);const type=this.g.profile.data.weapon;for(const[id,m]of Object.entries(this._v21Variants))m.visible=id===type;this._v21InspectCue=false;};
const sniperUpdate=Sniper.prototype.update;
Sniper.prototype.update=function(dt){
  sniperUpdate.call(this,dt);this.rig.rotation.set(0,0,0);
  if(this.melee||!this.g.player.alive)return;
  const phase=this.inspectLeft>0?1-this.inspectLeft/1.8:0;
  if(this.inspectLeft>1.62)this._v21InspectCue=false;
  if(this.inspectLeft>0&&phase>.46&&!this._v21InspectCue){this._v21InspectCue=true;this.g.audio.play("bolt",.22);}
  if(this.inspectLeft<=0)return;
  const arc=Math.sin(phase*Math.PI),wave=Math.sin(phase*Math.PI*2);
  const p={scout:[.16,-.08,.03],ranger:[.1,.05,.02],titan:[-.14,.16,.015],viper:[.23,-.12,.035],spectre:[.12,-.18,.02],rail:[-.18,.2,.012]}[this.g.profile.data.weapon]||[.1,.05,.02];
  this.group.position.x+=wave*p[2];this.group.rotation.y+=arc*p[0];this.group.rotation.z+=arc*p[1]+wave*.045;this.rig.rotation.x=arc*.035;this.rig.rotation.y=wave*.07;
};

Knife.prototype.update=function(dt,active,inspect,swap){
  this.cooldown=Math.max(0,this.cooldown-dt);this.attackAge+=dt;this.group.visible=active&&this.g.player.alive;if(!this.group.visible)return;
  const reduced=this.g.profile.data.settings.reduceMotion,swing=Math.max(0,1-this.attackAge/.3),arc=Math.sin(inspect*Math.PI),wave=Math.sin(inspect*Math.PI*2);
  this.group.position.set(.32+arc*.045,-.32-arc*.02-swap*.18,-.65+swing*.15);this.group.rotation.set(.25+swing*.75,-.3-arc*.42,-.4+swing*.9);
  this.model.rotation.set(0,0,0);this.model.userData.hinge.rotation.set(0,0,0);
  if(!reduced){
    if(this.type==="butterfly"){this.model.rotation.y=arc*.9;this.model.rotation.z=wave*.5;this.model.userData.hinge.rotation.z=Math.sin(inspect*Math.PI*6)*2.7;}
    else if(this.type==="karambit"){this.model.rotation.y=inspect*Math.PI*2;this.model.rotation.z=arc*.55;}
    else if(this.type==="tanto"){this.model.rotation.y=arc*.55;this.model.rotation.z=wave*.22;}
    else{this.model.rotation.y=arc*.42;this.model.rotation.x=wave*.12;}
  }
  if(this.g.input.held("fire")||this.g.input.tap("fire"))this.fire();
};

const botWeapons=["scout","ranger","titan","viper","spectre","rail"],addBot=Game.prototype.addBot;
Game.prototype.addBot=function(training=false){const b=addBot.call(this,training);if(b&&!training){b.weapon=botWeapons[b.index%botWeapons.length];b.ammo=WEAPONS[b.weapon].mag;}return b;};
Bot.prototype.prepareShot=function(){
  if(this.reloadLeft>0)return;if(!this.ammo){this.reloadLeft=WEAPONS[this.weapon].reload;this.routeTime=0;return;}
  const a=this.target;if(!a?.alive)return;const d=DIFFICULTIES[this.difficulty];
  this.windup=.12+d.reaction*.22;this.windupMax=this.windup;this.shotPoint.copy(a.pos).addScaledVector(a.vel,this.windup*d.prediction);
  const hc=(this.personality==="SHARPSHOOTER"?.24:this.personality==="CAMPER"?.18:.1)+d.accuracy*.16;
  this.shotPoint.y+=this.g.random()<hc?1.54:1.05;const dist=this.pos.distanceTo(a.pos);let spread=(1-d.accuracy)*(.6+dist*.012);
  if(this.g.random()<d.mistake*.22)spread*=2.4;this.shotPoint.x+=(this.g.random()-.5)*spread*2;this.shotPoint.y+=(this.g.random()-.5)*spread;this.laser.visible=true;
};

const eliminate=Effects.prototype.eliminate;
Effects.prototype.eliminate=function(pos,headshot=false){
  eliminate.call(this,pos,headshot);
  if(!headshot||!this.g.profile.data.settings.effects||this.g.profile.data.settings.reduceFlashes)return;
  const r=this.killRings[this.killCursor++%this.killRings.length];r.life=.65;r.mesh.position.copy(pos);r.mesh.position.y+=.18;r.mesh.quaternion.copy(this.g.camera.quaternion);r.mesh.material.color.set(0xffda89);r.mesh.scale.setScalar(.34);r.mesh.visible=true;
  this.burst(pos,0xffda89,18,9,.75,2);
};

const audioStart=AudioEngine.prototype.start;
AudioEngine.prototype.start=function(){audioStart.call(this);if(this.ctx&&this.bus&&!this.capture){try{this.capture=this.ctx.createMediaStreamDestination();this.bus.connect(this.capture);}catch{}}};
AudioEngine.prototype.getCaptureTrack=function(){return this.capture?.stream?.getAudioTracks?.()[0]||null;};
const audioPlay=AudioEngine.prototype.play;
AudioEngine.prototype.play=function(kind,volume=1,pan=0,weapon="ranger"){if(this.ctx?.state==="running"&&this.voices<=80)this.game?.replay?.captureAudio(kind,volume,pan,weapon);return audioPlay.call(this,kind,volume,pan,weapon);};

const gameStart=Game.prototype.start;
Game.prototype.start=async function(options){this.audio.game=this;return gameStart.call(this,options);};
Game.prototype.spawnWave=function(){
  this.clearBots();this.actors=[this.player];this.match.difficulty=Math.min(5,this.match.options.difficulty+Math.floor((this.match.wave-1)/4));
  const count=Math.min(10,2+Math.ceil(this.match.wave*.75));for(let i=0;i<count;i++)this.addBot();this.toast(`ONDA ${this.match.wave} · ${this.bots.length} INIMIGOS`);
};

Replay.prototype.reset=function(){this.stop(false);this.frames=[];this.audioEvents=[];this.best=null;this.pending=null;this.clock=0;};
Replay.prototype.captureAudio=function(kind,volume=1,pan=0,weapon="ranger"){if(this.playing||!this.g.match||this.g.match.phase!=="playing")return;const time=this.g.time;this.audioEvents.push({time,kind,volume,pan,weapon});const cutoff=time-9;while(this.audioEvents.length&&this.audioEvents[0].time<cutoff)this.audioEvents.shift();};
Replay.prototype.update=function(dt){if(this.g.match.phase!=="playing"||this.playing)return;this.clock+=dt;if(this.clock<.066)return;this.clock=0;this.frames.push(this.snapshot());if(this.frames.length>90)this.frames.shift();if(this.pending&&this.g.time>=this.pending.until)this.commit();};
Replay.prototype.markKill=function(score,label){if(!this.best||score>this.best.score){if(!this.pending||score>=this.pending.score){const frames=this.frames.slice(-60),g=this.g;this.pending={score,label,performer:(g.profile.data.name||"PLAYER").trim()||"PLAYER",weapon:g.weapon.melee?g.weapon.knife.spec.name:g.weapon.spec.name,until:g.time+.9,frames,from:frames[0]?.time??g.time-4};}}};
Replay.prototype.commit=function(){if(!this.pending)return;const p=this.pending,last=p.frames.at(-1)?.time??-1,frames=[...p.frames,...this.frames.filter(f=>f.time>last)].slice(-78),start=frames[0]?.time??p.from,end=frames.at(-1)?.time??this.g.time;this.best={score:p.score,label:p.label,performer:p.performer||"PLAYER",weapon:p.weapon||"SNIPER",frames,audio:this.audioEvents.filter(e=>e.time>=start-.05&&e.time<=end+.08)};this.pending=null;};
Replay.prototype.play=function(download=false){
  this.commit();if(!this.best?.frames.length)return;const g=this.g;this.saved=this.snapshot();this.savedWeapon=g.weapon.group.visible;this.savedKnife=g.weapon.knife.group.visible;
  this.playing=true;this.elapsed=0;this.index=0;this.audioIndex=0;this.q1=new T.Quaternion();this.q2=new T.Quaternion();this.nextCamera=new T.Vector3();
  g.weapon.group.visible=false;g.weapon.knife.group.visible=false;g.flow.ghost.visible=false;g.rope.visible=g.hook.visible=false;g.audio.environment(true);g.ui.el.hidden=false;g.ui.h.hidden=true;
  g.ui.el.innerHTML='<section class="replay-overlay"><div class="replay-killcam"><div class="replay-kicker"><span>ZD // MELHOR JOGADA</span><i>REC</i></div><h2 id="replay-player"></h2><div class="replay-loadout"><span id="replay-weapon"></span><b id="replay-title"></b></div></div><progress id="replay-progress" max="1" value="0"></progress><button id="replay-close" class="secondary">VOLTAR AO RESULTADO</button><p>REPLAY DA PARTIDA · CÂMERA + ÁUDIO GRAVADOS</p></section>';
  document.querySelector("#replay-player").textContent=this.best.performer||"PLAYER";
  document.querySelector("#replay-weapon").textContent=this.best.weapon||"SNIPER";
  document.querySelector("#replay-title").textContent=this.best.label;
  document.querySelector("#replay-close").onclick=()=>this.stop();
  if(download&&typeof MediaRecorder!=="undefined"&&g.canvas.captureStream){
    try{
      this.stream=g.canvas.captureStream(30);const track=g.audio.getCaptureTrack();if(track)this.stream.addTrack(track.clone());
      const mime=["video/webm;codecs=vp9,opus","video/webm;codecs=vp8,opus","video/webm;codecs=vp9","video/webm;codecs=vp8","video/webm"].find(t=>MediaRecorder.isTypeSupported(t));
      const recorder=this.recorder=new MediaRecorder(this.stream,mime?{mimeType:mime}:undefined),chunks=[];
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
      recorder.onstop=()=>{const blob=new Blob(chunks,{type:recorder.mimeType}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="zero-distance-highlight.webm";a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);this.stream?.getTracks().forEach(t=>t.stop());this.stream=null;};
      recorder.start();
    }catch{g.toast("Exportação de vídeo indisponível neste navegador.");}
  }
};
Replay.prototype.tick=function(dt){
  if(!this.playing)return;this.elapsed+=dt;const frames=this.best.frames,start=frames[0].time,end=frames.at(-1).time,time=start+this.elapsed;
  while(this.audioIndex<(this.best.audio?.length||0)&&this.best.audio[this.audioIndex].time<=time){const e=this.best.audio[this.audioIndex++];if(e.time>=start-.05)this.g.audio.play(e.kind,e.volume,e.pan,e.weapon);}
  while(this.index<frames.length-1&&frames[this.index+1].time<=time)this.index++;const a=frames[this.index],b=frames[this.index+1]||a;this.apply(a);
  const t=Math.max(0,Math.min(1,(time-a.time)/Math.max(.001,b.time-a.time)));this.nextCamera.fromArray(b.camera);this.g.camera.position.lerp(this.nextCamera,t);this.q1.fromArray(a.quaternion);this.q2.fromArray(b.quaternion);this.g.camera.quaternion.copy(this.q1.slerp(this.q2,t));this.g.camera.fov=a.fov+(b.fov-a.fov)*t;this.g.camera.updateProjectionMatrix();
  const progress=document.querySelector("#replay-progress");if(progress)progress.value=Math.min(1,this.elapsed/Math.max(.1,end-start));if(time>end+.4)this.stop();
};
Replay.prototype.stop=function(show=true){if(!this.playing)return;this.playing=false;if(this.recorder?.state==="recording")this.recorder.stop();this.recorder=null;this.g.audio.environment(false);if(this.saved)this.apply(this.saved);this.g.weapon.group.visible=this.savedWeapon;this.g.weapon.knife.group.visible=this.savedKnife;if(show)this.g.ui.result();};
globalThis.__ZD_PATCH="2.1.1";
