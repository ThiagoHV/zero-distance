import * as T from '../../vendor/three.module.js';
import { KNIVES } from '../config.js';
import { createKnife, knifeForRoot } from './knives/KnifeFactory.js';
import { createKnifeV3 } from './knives/KnifeV3Asset.js';
import * as V1Animations from './knives/KnifeAnimations.js';
import * as V2Animations from './knives/KnifeAnimationsV2.js';
import * as V3Animations from './knives/KnifeAnimationsV3.js';

export { createKnife } from './knives/KnifeFactory.js';

export function buildKnife(type, skin='default', version='v1') {
  const id=typeof skin==='string'?skin:'default';
  return version==='v3'?createKnifeV3(type,id).root:createKnife(type,id,version).root;
}

export function disposeModel(root) {
  const knife=knifeForRoot(root);
  if(knife){knife.dispose();return;}
  const geometries=new Set(),materials=new Set();
  root.traverse(o=>{
    if(o.geometry)geometries.add(o.geometry);
    if(o.material)for(const m of [o.material].flat())materials.add(m);
  });
  geometries.forEach(g=>g.dispose());
  materials.forEach(m=>m.dispose());
}

export class Knife {
  constructor(g){
    this.g=g;
    this.group=new T.Group();
    g.camera.add(this.group);
    this.ray=new T.Raycaster();
    this.direction=new T.Vector3();
    this.reset();
  }

  reset(){
    if(this.asset){
      if(this.mountRoot)this.group.remove(this.mountRoot);else this.group.remove(this.asset.root);
      this.asset.dispose();
    }
    this.group.position.set(0.25,-0.05,0.18);
    this.group.scale.setScalar(1.18);
    this.group.rotation.set(0,0,0);
    this.type=this.g.profile.data.knife;
    const requested=this.g.profile.data.knifeVersion;
    this.version=requested==='v3'?'v3':requested==='v2'?'v2':'v1';
    this.animations=this.version==='v3'?V3Animations:this.version==='v2'?V2Animations:V1Animations;
    this.spec=KNIVES[this.type];
    this.asset=this.version==='v3'
      ?createKnifeV3(this.type,this.g.profile.data.knifeSkin)
      :createKnife(this.type,this.g.profile.data.knifeSkin,this.version);
    this.root=this.model=this.asset.root;
    if(this.version==='v2'){
      this.spinPivot=new T.Group();
      this.spinPivot.name='knife.v2.pivot';
      const p=this.type==='karambit'&&this.asset.ring?this.asset.ring.position.clone():new T.Vector3();
      this.spinPivot.position.copy(p);
      this.root.position.copy(p).multiplyScalar(-1);
      this.spinPivot.add(this.root);
      this.group.add(this.spinPivot);
      this.mountRoot=this.spinPivot;
    }else{
      this.spinPivot=null;
      this.root.position.set(0,0,0);
      this.group.add(this.root);
      this.mountRoot=this.root;
    }
    this.animations.preloadAudio?.(this.g.audio);
    this.cooldown=0;
    this.attackAge=99;
    this.attackDuration=.42;
    this.attackName=null;
    this.attackHeavy=false;
    this.drawName=this.animations.selectDraw(this.type,0);
    this.inspectName=this.animations.selectInspect(this.type,0);
    this.drawCount=0;
    this.inspectCount=0;
    this.attackCount=0;
    this.drawPrepared=false;
    this.inspectPrepared=false;
    this.wasDrawActive=false;
    this.wasInspectActive=false;
    this.group.visible=false;
    this.animations.resetKnifePose(this);
  }

  setSkin(id){this.asset.setSkin(id);}

  getDrawDuration(){
    if(this.version==='v3'){
      this.drawName=this.animations.selectDraw(this.type,this.drawCount++);
      this.drawPrepared=true;
    }
    return this.animations.drawDuration(this.type,this.drawName,this);
  }

  getInspectDuration(){
    if(this.version==='v3'){
      this.inspectName=this.animations.selectInspect(this.type,this.inspectCount++);
      this.inspectPrepared=true;
    }
    return this.animations.inspectDuration(this.type,this.inspectName,this);
  }

  update(dt,active,inspectPhase,drawPhase,drawActive=false,inspectActive=false){
    this.cooldown=Math.max(0,this.cooldown-dt);
    this.attackAge+=dt;
    this.group.visible=active&&this.g.player.alive;
    if(!this.group.visible){
      if(this.version==='v3')this.animations.resetKnifePose(this);
      this.wasDrawActive=drawActive;
      this.wasInspectActive=inspectActive;
      return;
    }
    const reduced=this.g.profile.data.settings.reduceMotion;
    this._animDt=dt;
    if(drawActive&&!this.wasDrawActive){
      if(this.drawPrepared)this.drawPrepared=false;
      else this.drawName=this.animations.selectDraw(this.type,this.drawCount++);
      this.animations.onDraw?.(this,this.drawName);
    }
    if(inspectActive&&!this.wasInspectActive){
      if(this.inspectPrepared)this.inspectPrepared=false;
      else this.inspectName=this.animations.selectInspect(this.type,this.inspectCount++);
      this.animations.onInspect?.(this,this.inspectName);
    }
    this.wasDrawActive=drawActive;
    this.wasInspectActive=inspectActive;

    if(this.attackName&&this.attackAge<this.attackDuration){
      this.animations.animateKnife(this,this.attackName,this.attackAge/this.attackDuration,reduced);
    }else if(inspectActive){
      this.animations.animateKnife(this,this.inspectName,inspectPhase,reduced);
    }else if(drawActive){
      this.animations.animateKnife(this,this.drawName,drawPhase,reduced);
    }else{
      this.animations.resetKnifePose(this);
    }

    const light=this.g.input.held('fire')||this.g.input.tap('fire');
    const heavy=this.g.input.held('scope')||this.g.input.tap('scope');
    if(light)this.fire(false);
    else if(heavy)this.fire(true);
  }

  fire(heavy=false){
    const g=this.g,p=g.player;
    if(this.cooldown||g.weapon.swapLeft>0||!p.alive)return;
    g.weapon.inspectLeft=0;
    this.wasInspectActive=false;

    g.camera.getWorldDirection(this.direction);
    this.ray.set(g.camera.position,this.direction);
    this.ray.far=this.spec.range;
    g.scene.updateMatrixWorld(true);
    const hit=this.ray.intersectObjects(g.hitMeshes,false).find(h=>h.object.visible&&h.object.userData.actor.alive&&h.object.userData.actor.group.visible);
    const wall=g.world.cast(g.camera.position,this.direction,this.spec.range);
    const actorHit=hit&&(!wall||hit.distance<wall.distance)?hit:null;
    const connected=!!actorHit||!!wall;

    const attackIndex=this.attackCount++;
    this.attackHeavy=heavy;
    this.attackName=this.version==='v3'
      ?this.animations.selectAttack(this.type,attackIndex,{heavy,hit:connected})
      :this.animations.selectAttack(this.type,attackIndex);
    this.attackAge=0;
    this.attackDuration=this.version==='v3'
      ?this.animations.attackDuration(this.type,this.attackName,this)
      :Math.min(.58,Math.max(.30,this.spec.interval*.9));
    this.cooldown=this.spec.interval;
    p.spawnProtection=0;
    if(this.version==='v3')this.animations.onAttack?.(this,this.attackName);
    else g.audio.play('dash',0.25);
    g.match.stats.shots++;

    if(actorHit){
      g.match.stats.hits++;
      g.hitAt=g.time;
      g.headHit=false;
      g.lastDamageNumber=this.spec.damage;
      g.lastHitPosition=actorHit.point.clone();
      g.effects.burst(actorHit.point,this.spec.color,12,4,0.4);
      if(this.version==='v3')this.animations.onHit?.(this,this.attackName);
      else g.audio.play('hit');
      g.damage(actorHit.object.userData.actor,this.spec.damage*(g.match.upgrades?.damage||1),p,'torso',actorHit.distance);
    }else if(wall&&this.version==='v3'){
      this.animations.onWall?.(this,this.attackName);
    }
  }
}
