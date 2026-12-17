import * as T from "../../vendor/three.module.js";
import { Flow } from "../systems/Flow.js";
import { Effects } from "../effects/Effects.js";
import { AudioEngine } from "../core/Audio.js";
import { Game } from "../core/Game.js";
import { Replay } from "../systems/Replay.js";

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

// Authentic CS2 3D weapon viewmodels handle their own per-weapon meshes and inspect clips in Sniper.js.

// Weapon, Bot & Player logic are natively implemented in Sniper.js, Bot.js, and Player.js.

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
AudioEngine.prototype.play=function(kind,volume=1,pan=0,weapon="ak47"){if(this.ctx?.state==="running"&&this.voices<=80)this.game?.replay?.captureAudio(kind,volume,pan,weapon);return audioPlay.call(this,kind,volume,pan,weapon);};

const gameStart=Game.prototype.start;
Game.prototype.start=async function(options){this.audio.game=this;return gameStart.call(this,options);};

Replay.prototype.reset=function(){this.stop(false);this.frames=[];this.audioEvents=[];this.best=null;this.pending=null;this.clock=0;};
Replay.prototype.captureAudio=function(kind,volume=1,pan=0,weapon="ak47"){if(this.playing||!this.g.match||this.g.match.phase!=="playing")return;const time=this.g.time;this.audioEvents.push({time,kind,volume,pan,weapon});const cutoff=time-9;while(this.audioEvents.length&&this.audioEvents[0].time<cutoff)this.audioEvents.shift();};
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
