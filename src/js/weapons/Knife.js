import * as T from '../../vendor/three.module.js';
import { KNIVES } from '../config.js';
export function buildKnife(type, accent = 0x98cad0) {
  const group = new T.Group();
  const steel = new T.MeshStandardMaterial({color:0xbccdd8,metalness:0.85,roughness:0.24,side:T.DoubleSide});
  const grip = new T.MeshStandardMaterial({color:0x172735,metalness:0.35,roughness:0.7});
  const trim = new T.MeshStandardMaterial({color:accent,metalness:0.5,roughness:0.3});
  function box(x,y,z,w,h,d,mat=grip,parent=group){const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),mat);mesh.position.set(x,y,z);parent.add(mesh);return mesh;}
  box(0,-0.12,0,0.09,0.27,0.075);
  for(let j=0;j<4;j++) box(0,-0.05-j*0.055,0.041,0.075,0.014,0.008,trim);
  const shape=new T.Shape();
  if(type==='karambit') {shape.moveTo(-0.04,0);shape.bezierCurveTo(-0.22,0.18,-0.22,0.38,0.05,0.47);shape.bezierCurveTo(-0.08,0.25,0.11,0.18,0.04,0);}
  else {shape.moveTo(-0.045,0);shape.lineTo(-0.045,type==='tanto'?0.32:0.28);shape.lineTo(0, type==='tanto'?0.43:0.48);shape.lineTo(0.055,0.25);shape.lineTo(0.055,0);}
  const blade=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:0.018,bevelEnabled:true,bevelThickness:0.005,bevelSize:0.004,bevelSegments:1,steps:1}),steel);group.add(blade);
  box(0,0,0.01,0.15,0.035,0.085,trim);
  const hinge=new T.Group();group.add(hinge);
  if(type==='butterfly'){box(0.075,-0.11,0,0.055,0.28,0.065,trim,hinge);box(-0.075,-0.11,0,0.055,0.28,0.065,grip);}
  if(type==='karambit'){const ring=new T.Mesh(new T.TorusGeometry(0.065,0.014,6,16),trim);ring.position.y=-0.31;group.add(ring);}
  box(0.01,-0.16,0.05,0.14,0.12,0.12,grip);
  group.userData.hinge=hinge;
  return group;
}
export function disposeModel(group) {
 const geometries=new Set(),materials=new Set();group.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)materials.add(o.material);});
 geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
}
export class Knife {
 constructor(g){this.g=g;this.group=new T.Group();g.camera.add(this.group);this.ray=new T.Raycaster();this.direction=new T.Vector3();this.reset();}
 reset(){if(this.model){this.group.remove(this.model);disposeModel(this.model);}this.type=this.g.profile.data.knife;this.spec=KNIVES[this.type];this.model=buildKnife(this.type,this.spec.color);this.group.add(this.model);this.cooldown=0;this.attackAge=10;this.group.visible=false;}
 update(dt,active,inspect,swap){
  this.cooldown=Math.max(0,this.cooldown-dt);this.attackAge+=dt;this.group.visible=active&&this.g.player.alive;
  if(!this.group.visible)return;
  const reduced=this.g.profile.data.settings.reduceMotion;
  const swing=Math.max(0,1-this.attackAge/0.3);
  const arc=Math.sin(inspect*Math.PI);
  this.group.position.set(0.32+arc*0.06,-0.32-arc*0.025-swap*0.18,-0.65+swing*0.15);
  this.group.rotation.set(0.25+swing*0.75, -0.3-arc*0.55, -0.4+swing*0.9+(reduced?0:Math.sin(inspect*Math.PI*2)*0.35));
  this.model.rotation.y=reduced?0:arc*(this.type==='karambit'?Math.PI*2:0.8);
  this.model.userData.hinge.rotation.z=this.type==='butterfly'&&!reduced?Math.sin(inspect*Math.PI*4)*2.5:0;
  if(this.g.input.held('fire')||this.g.input.tap('fire'))this.fire();
 }
 fire(){
  const g=this.g,p=g.player;
  if(this.cooldown||g.weapon.swapLeft>0||!p.alive)return;
  g.weapon.inspectLeft=0;this.attackAge=0;this.cooldown=this.spec.interval;p.spawnProtection=0;
  g.audio.play('dash',0.25);g.match.stats.shots++;
  g.camera.getWorldDirection(this.direction);this.ray.set(g.camera.position,this.direction);this.ray.far=this.spec.range;
  g.scene.updateMatrixWorld(true);
  const hit=this.ray.intersectObjects(g.hitMeshes,false).find(h=>h.object.visible&&h.object.userData.actor.alive&&h.object.userData.actor.group.visible);
  const wall=g.world.cast(g.camera.position,this.direction,this.spec.range);
  if(hit&&(!wall||hit.distance<wall.distance)){
    g.match.stats.hits++;g.hitAt=g.time;g.headHit=false;g.lastDamageNumber=this.spec.damage;g.lastHitPosition=hit.point.clone();
    g.effects.burst(hit.point,this.spec.color,12,4,0.4);g.audio.play('hit');
    g.damage(hit.object.userData.actor,this.spec.damage*(g.match.upgrades?.damage||1),p,'torso',hit.distance);
  }
 }
}
