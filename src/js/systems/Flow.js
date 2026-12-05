import * as T from '../../vendor/three.module.js';
import { isCourse } from './Rules.js';
export class Flow {
 constructor(g){this.g=g;this.ghost=new T.Group();const mat=new T.MeshBasicMaterial({color:0x85eaff,transparent:true,opacity:0.3,depthWrite:false});const body=new T.Mesh(new T.BoxGeometry(0.55,1.25,0.35),mat);body.position.y=0.8;this.ghost.add(body);const head=new T.Mesh(new T.IcosahedronGeometry(0.22,1),mat);head.position.y=1.6;this.ghost.add(head);g.scene.add(this.ghost);this.reset();}
 reset(){this.moves=[];this.lastAction='';this.lastActionAt=-10;this.until=-10;this.combo=0;this.trailClock=0;this.ghostIndex=0;this.ghost.visible=false;}
 action(name){if(!['jump','dash','grapple','glide'].includes(name))return;const now=this.g.time;if(name===this.lastAction&&now-this.lastActionAt<1.2)return;this.lastAction=name;this.lastActionAt=now;this.moves=this.moves.filter(m=>now-m.at<5);if(!this.moves.some(m=>m.name===name))this.moves.push({name,at:now});this.combo=this.moves.length;this.until=now+2;if(this.combo>=3)this.g.audio.play('ui',0.18);}
 update(dt){const g=this.g,p=g.player;this.trailClock+=dt;if(p.alive&&p.vel.length()>13&&this.trailClock>0.09){this.trailClock=0;g.effects.burst(p.pos,0x88e8e0,2,0.4,0.35,0);}this.moves=this.moves.filter(m=>g.time-m.at<5);this.combo=this.moves.length;
 const m=g.match,record=g.profile.data.ghosts?.[m?.options?.map]||(m?.options?.map==='skybreak'?g.profile.data.ghost:null);this.ghost.visible=!!(record&&isCourse(m)&&m.phase==='playing'&&m.options.modifier==='standard');if(!this.ghost.visible)return;
 const frames=record.frames;while(this.ghostIndex<frames.length-2&&frames[this.ghostIndex+1][0]<m.time)this.ghostIndex++;
 const a=frames[this.ghostIndex],b=frames[this.ghostIndex+1]||a;if(!a)return;const t=Math.max(0,Math.min(1,(m.time-a[0])/Math.max(0.001,b[0]-a[0])));this.ghost.position.set(a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,a[3]+(b[3]-a[3])*t);this.ghost.rotation.y=a[4];
 }
}
