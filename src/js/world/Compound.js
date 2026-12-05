import * as T from "../../vendor/three.module.js";
import { GLTFLoader } from "../../vendor/GLTFLoader.js";

const DENSITY=.5;
const TEX={
  Dark:new URL("../../assets/openfire/prototype/Dark/texture_09.png",import.meta.url).href,
  Orange:new URL("../../assets/openfire/prototype/Orange/texture_13.png",import.meta.url).href,
  Light:new URL("../../assets/openfire/prototype/Light/texture_13.png",import.meta.url).href,
  Purple:new URL("../../assets/openfire/prototype/Purple/texture_13.png",import.meta.url).href,
  Green:new URL("../../assets/openfire/prototype/Green/texture_13.png",import.meta.url).href,
};
const FALLBACK={Dark:0x484a50,Orange:0xc87031,Light:0xd8d6d0,Purple:0x795a91,Green:0x62875c};
const CRATES={
  medium:new URL("../../assets/openfire/crates/crate-medium.glb",import.meta.url).href,
  wide:new URL("../../assets/openfire/crates/crate-wide.glb",import.meta.url).href,
  small:new URL("../../assets/openfire/crates/crate-small.glb",import.meta.url).href,
};
const PICKUP_MODELS={
  sniper:new URL("../../assets/openfire/pickups/blaster-r.glb",import.meta.url).href,
  shotgun:new URL("../../assets/openfire/pickups/blaster-h.glb",import.meta.url).href,
  grenade:new URL("../../assets/openfire/pickups/grenade-b.glb",import.meta.url).href,
};
const textureLoader=new T.TextureLoader();
const gltfLoader=new GLTFLoader();
const baseTextures=new Map();

function baseTexture(theme){
  if(baseTextures.has(theme))return baseTextures.get(theme);
  const tex=textureLoader.load(TEX[theme]);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.colorSpace=T.SRGBColorSpace;
  baseTextures.set(theme,tex);
  return tex;
}
function faceMaterial(theme,u,v){
  const map=baseTexture(theme).clone();
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.set(Math.max(.01,u*DENSITY),Math.max(.01,v*DENSITY));
  map.colorSpace=T.SRGBColorSpace;
  map.needsUpdate=true;
  return new T.MeshStandardMaterial({color:0xffffff,map,roughness:1,metalness:0});
}
function boxMaterials(theme,s){
  return [
    faceMaterial(theme,s.z,s.y),faceMaterial(theme,s.z,s.y),
    faceMaterial(theme,s.x,s.z),faceMaterial(theme,s.x,s.z),
    faceMaterial(theme,s.x,s.y),faceMaterial(theme,s.x,s.y),
  ];
}
function addBox(w,size,pos,theme="Dark",solid=true){
  const mesh=new T.Mesh(new T.BoxGeometry(size.x,size.y,size.z),boxMaterials(theme,size));
  mesh.position.copy(pos);mesh.castShadow=solid;mesh.receiveShadow=true;w.root.add(mesh);
  if(solid){w.physics.add(mesh);w.surfaces.push(mesh);}
  return mesh;
}
function addCollider(w,size,pos){
  const mesh=new T.Mesh(new T.BoxGeometry(size.x,size.y,size.z),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));
  mesh.position.copy(pos);mesh.visible=false;w.root.add(mesh);w.physics.add(mesh);return mesh;
}
function wallWithDoor(w,axis,fixed,length,height,t,hasDoor,center,theme){
  const doorW=3,doorH=2.6;
  if(!hasDoor){
    if(axis==="x")addBox(w,new T.Vector3(length,height,t),new T.Vector3(center.x,height*.5,fixed),theme);
    else addBox(w,new T.Vector3(t,height,length),new T.Vector3(fixed,height*.5,center.z),theme);
    return;
  }
  const seg=(length-doorW)*.5,off=doorW*.5+seg*.5,lintel=height-doorH;
  if(axis==="x"){
    addBox(w,new T.Vector3(seg,height,t),new T.Vector3(center.x-off,height*.5,fixed),theme);
    addBox(w,new T.Vector3(seg,height,t),new T.Vector3(center.x+off,height*.5,fixed),theme);
    addBox(w,new T.Vector3(doorW,lintel,t),new T.Vector3(center.x,doorH+lintel*.5,fixed),theme);
  }else{
    addBox(w,new T.Vector3(t,height,seg),new T.Vector3(fixed,height*.5,center.z-off),theme);
    addBox(w,new T.Vector3(t,height,seg),new T.Vector3(fixed,height*.5,center.z+off),theme);
    addBox(w,new T.Vector3(t,lintel,doorW),new T.Vector3(fixed,doorH+lintel*.5,center.z),theme);
  }
}
function addBuilding(w,center,width,depth,height,doorSide,theme){
  const t=.4,hw=width*.5,hd=depth*.5;
  wallWithDoor(w,"x",center.z-hd,width,height,t,doorSide==="south",center,theme);
  wallWithDoor(w,"x",center.z+hd,width,height,t,doorSide==="north",center,theme);
  wallWithDoor(w,"z",center.x-hw,depth,height,t,doorSide==="west",center,theme);
  wallWithDoor(w,"z",center.x+hw,depth,height,t,doorSide==="east",center,theme);
  addBox(w,new T.Vector3(width+t,.4,depth+t),new T.Vector3(center.x,height+.2,center.z),theme);
  w.node(center.x,.05,center.z,"COVER");
  w.node(center.x,height+.42,center.z,"HIGH_GROUND");
}
function addSlope(w,bottom,top,width=3,theme="Purple"){
  const delta=top.clone().sub(bottom),horiz=Math.hypot(delta.x,delta.z),run=Math.hypot(horiz,delta.y);
  const fwd=delta.clone().normalize(),right=new T.Vector3().crossVectors(T.Object3D.DEFAULT_UP,fwd);
  if(right.length()<.001)right.set(1,0,0);else right.normalize();
  const up=new T.Vector3().crossVectors(fwd,right).normalize();
  const basis=new T.Matrix4().makeBasis(right,up,fwd);
  const mesh=new T.Mesh(new T.BoxGeometry(width,.5,run),boxMaterials(theme,new T.Vector3(width,.5,run)));
  mesh.position.copy(bottom).add(top).multiplyScalar(.5);mesh.quaternion.setFromRotationMatrix(basis);
  mesh.castShadow=true;mesh.receiveShadow=true;w.root.add(mesh);w.surfaces.push(mesh);
  const steps=Math.ceil(Math.abs(delta.y)/.36);
  for(let i=0;i<steps;i++){
    const f=(i+.5)/steps,topY=(i+1)/steps*delta.y;
    const cx=bottom.x+delta.x*f,cz=bottom.z+delta.z*f;
    const sx=Math.max(.22,Math.abs(delta.x)/steps+.16),sz=Math.max(.22,Math.abs(delta.z)/steps+.16);
    addCollider(w,new T.Vector3(Math.abs(delta.x)>Math.abs(delta.z)?sx:width,topY,Math.abs(delta.x)>Math.abs(delta.z)?width:sz),new T.Vector3(cx,topY*.5,cz));
    w.node(cx,topY+.03,cz,"HIGH_GROUND");
  }
}
function addCover(w,pos){addBox(w,new T.Vector3(2,1.4,2),pos.clone().add(new T.Vector3(0,.7,0)),"Green");w.node(pos.x,.05,pos.z,"COVER");}
function addCrate(w,file,pos,scale=1.6){
  addCollider(w,new T.Vector3(.9*scale,.9*scale,.9*scale),pos.clone().add(new T.Vector3(0,.45*scale,0)));
  gltfLoader.load(CRATES[file],gltf=>{
    if(!w.root?.parent)return;
    const inst=gltf.scene;inst.position.copy(pos);inst.scale.setScalar(scale);
    inst.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;w.surfaces.push(o);}});
    w.root.add(inst);
  });
}
function addPadVisual(w,p){
  const disc=new T.Mesh(new T.CylinderGeometry(1.18,1.18,.09,24),new T.MeshLambertMaterial({color:0x1b383d,emissive:0x0a5f60,emissiveIntensity:.75}));
  disc.position.set(p.x,p.y+.055,p.z);w.root.add(disc);
  const ring=new T.Mesh(new T.TorusGeometry(.83,.075,6,28),new T.MeshBasicMaterial({color:0x78f1df}));
  ring.rotation.x=-Math.PI/2;ring.position.set(p.x,p.y+.12,p.z);w.root.add(ring);
  w.compoundAnimated.push({ring,base:p.y+.12,phase:p.x+p.z});
}
function addPad(w,x,z,vx,vy,vz,label,target){
  const p=w.pad(x,0,z,vx,vy,vz,label,target);addPadVisual(w,p);return p;
}
function pickupMat(color,emit=.45){
  return new T.MeshLambertMaterial({color,emissive:color,emissiveIntensity:emit});
}
function pickupBox(parent,size,pos,color,emit=.45){
  const m=new T.Mesh(new T.BoxGeometry(size.x,size.y,size.z),pickupMat(color,emit));
  m.position.copy(pos);parent.add(m);return m;
}
function pickupCyl(parent,r,h,pos,color,emit=.45){
  const m=new T.Mesh(new T.CylinderGeometry(r,r,h,16),pickupMat(color,emit));
  m.position.copy(pos);parent.add(m);return m;
}
function pickupMarker(w,kind,pos,weaponId=""){
  const color={health:0x4dff66,ammo:0xffb333,grenade:0xe6e659,weapon:0xb3ccff}[kind]||0xffffff;
  const visual=new T.Group();
  visual.position.copy(pos).add(new T.Vector3(0,1,0));
  w.root.add(visual);
  const modelUrl=kind==="weapon"?PICKUP_MODELS[weaponId]:kind==="grenade"?PICKUP_MODELS.grenade:null;
  if(modelUrl){
    gltfLoader.load(modelUrl,gltf=>{
      if(!visual.parent)return;
      const model=gltf.scene;model.scale.setScalar(1.4);
      model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
      visual.add(model);
    });
  }else if(kind==="health"){
    pickupBox(visual,new T.Vector3(.5,.34,.4),new T.Vector3(),0xf2f2f7,.2);
    pickupBox(visual,new T.Vector3(.32,.1,.02),new T.Vector3(0,.04,.21),0xd93333,.7);
    pickupBox(visual,new T.Vector3(.1,.26,.02),new T.Vector3(0,.04,.21),0xd93333,.7);
  }else if(kind==="ammo"){
    pickupBox(visual,new T.Vector3(.4,.24,.3),new T.Vector3(),0x4d4533,.25);
    for(let i=0;i<3;i++)pickupCyl(visual,.05,.2,new T.Vector3((i-1)*.12,.2,0),0xffcc4d,.5);
  }
  const light=new T.PointLight(color,.8,3);light.position.y=.7;visual.add(light);
  w.pickupDecor.push({g:visual,base:visual.position.y,phase:pos.x+pos.z});
}

export function buildCompound(w){
  w.compoundAnimated=[];w.pickupDecor=[];w.detailTextures=[];w.detailGroup=new T.Group();w.root.add(w.detailGroup);
  w.aiBounds={x:31,z:31};w.spawnYaw=Math.PI*.75;w.courseYaw=-Math.PI/2;w.voidStartY=-2.5;w.voidSeconds=4;w.waterZones=[];

  // OpenFire Compound — exact procedural dimensions.
  const s=64,h=7;
  addBox(w,new T.Vector3(s,1,s),new T.Vector3(0,-.5,0),"Dark");
  addBox(w,new T.Vector3(s,h,1),new T.Vector3(0,h*.5,-s*.5),"Orange");
  addBox(w,new T.Vector3(s,h,1),new T.Vector3(0,h*.5,s*.5),"Orange");
  addBox(w,new T.Vector3(1,h,s),new T.Vector3(-s*.5,h*.5,0),"Orange");
  addBox(w,new T.Vector3(1,h,s),new T.Vector3(s*.5,h*.5,0),"Orange");

  addBuilding(w,new T.Vector3(-18,0,-18),14,12,4,"east","Light");
  addBuilding(w,new T.Vector3(18,0,-18),14,12,4,"west","Light");
  addBuilding(w,new T.Vector3(-18,0,18),14,12,4,"north","Light");
  addBuilding(w,new T.Vector3(18,0,18),14,12,4,"south","Light");
  addBuilding(w,new T.Vector3(0,0,0),12,12,5,"south","Purple");
  addSlope(w,new T.Vector3(8.5,0,6),new T.Vector3(6.5,5.2,6),3,"Purple");

  for(const p of [new T.Vector3(0,0,-20),new T.Vector3(0,0,20),new T.Vector3(-20,0,0),new T.Vector3(20,0,0)])addCover(w,p);
  addCrate(w,"medium",new T.Vector3(-8,0,-8),1.6);
  addCrate(w,"wide",new T.Vector3(8,0,8),1.6);
  addCrate(w,"small",new T.Vector3(-9,0,10),1.6);

  const spawnPts=[[-26,-26],[26,26],[-26,26],[26,-26],[0,-27],[0,27],[-18,-18],[18,18]];
  for(const [x,z] of spawnPts){w.spawns.push(new T.Vector3(x,.06,z));w.node(x,.06,z,"FLANK");}

  // Original pickup locations, kept as visual landmarks only.
  pickupMarker(w,"weapon",new T.Vector3(0,5.4,0),"sniper");
  pickupMarker(w,"health",new T.Vector3(-18,0,-18));
  pickupMarker(w,"health",new T.Vector3(18,0,18));
  pickupMarker(w,"ammo",new T.Vector3(-18,0,18));
  pickupMarker(w,"grenade",new T.Vector3(18,0,-18));
  pickupMarker(w,"weapon",new T.Vector3(0,0,18),"shotgun");

  // ZERO DISTANCE jump-pad layer; geometry above remains 1:1 with the source.
  addPad(w,-9,-18,-5.29,23,0,"NW ROOFTOP",new T.Vector3(-18,4.42,-18));
  addPad(w,9,-18,5.29,23,0,"NE ROOFTOP",new T.Vector3(18,4.42,-18));
  addPad(w,-18,9,0,23,5.29,"SW ROOFTOP",new T.Vector3(-18,4.42,18));
  addPad(w,18,9,0,23,5.29,"SE ROOFTOP",new T.Vector3(18,4.42,18));
  addPad(w,0,10,0,18.9,-8.33,"CENTER ROOF",new T.Vector3(0,5.42,0));
  addPad(w,0,-10,0,18.9,8.33,"CENTER ROOF",new T.Vector3(0,5.42,0));
  addPad(w,-27,0,27,24,0,"EAST EXPRESS",new T.Vector3(27,.05,0));
  addPad(w,27,0,-27,24,0,"WEST EXPRESS",new T.Vector3(-27,.05,0));

  // Navigation nodes do not change the visible source geometry.
  for(let x=-27;x<=27;x+=6)for(let z=-27;z<=27;z+=6){
    const inNW=x>-25&&x<-11&&z>-24&&z<-12;
    const inNE=x>11&&x<25&&z>-24&&z<-12;
    const inSW=x>-25&&x<-11&&z>12&&z<24;
    const inSE=x>11&&x<25&&z>12&&z<24;
    const inC=x>-6&&x<6&&z>-6&&z<6;
    if(!inNW&&!inNE&&!inSW&&!inSE&&!inC)w.node(x,.05,z,"PATROL");
  }
  for(const [x,z] of [[-18,-18],[18,-18],[-18,18],[18,18],[0,0],[-11,-18],[11,-18],[-18,24],[18,12],[0,-6],[0,6]])w.node(x,.05,z,"COVER");

  w.regions=[
    ["CENTRAL PLAZA",0,.05,8],["CENTRAL ROOF",0,5.42,0],
    ["NW BUILDING",-18,.05,-18],["NE BUILDING",18,.05,-18],
    ["SW BUILDING",-18,.05,18],["SE BUILDING",18,.05,18],
    ["NORTH STREET",0,.05,-24],["SOUTH STREET",0,.05,24],["WEST STREET",-24,.05,0],["EAST STREET",24,.05,0]
  ];
  w.trainingSpawn=new T.Vector3(0,.08,27);w.trainingYaw=Math.PI;
  w.trainingTargets=[
    new T.Vector3(0,5.42,0),new T.Vector3(-18,4.42,-18),new T.Vector3(18,4.42,-18),
    new T.Vector3(-20,.08,0),new T.Vector3(20,.08,0),new T.Vector3(-18,4.42,18),new T.Vector3(18,4.42,18)
  ];
  w.courseSpawn=new T.Vector3(-26,.08,26);w.courseYaw=-Math.PI/2;
  w.checkpoints=[
    {p:new T.Vector3(-18,1,26),label:"SPRINT",action:"sprint"},
    {p:new T.Vector3(-18,1,9),label:"JUMP PAD",action:"jump"},
    {p:new T.Vector3(-18,4.9,-10),label:"DASH",action:"dash"},
    {p:new T.Vector3(6.7,5.7,6),label:"GRAPPLE",action:"grapple"},
    {p:new T.Vector3(18,4.9,18),label:"GLIDE",action:"glide"},
    {p:new T.Vector3(27,1,0),label:"COMBO",action:"combo"}
  ];
  const ringMat=new T.MeshBasicMaterial({color:0x78f1df});
  w.rings=w.checkpoints.map(c=>{const r=new T.Mesh(new T.TorusGeometry(1.25,.08,6,24),ringMat);r.position.copy(c.p);r.visible=false;w.root.add(r);return r;});
}

export function animateCompound(w,time,settings){
  for(const a of w.compoundAnimated){a.ring.rotation.z=time*.9;a.ring.position.y=a.base+Math.sin(time*2.5+a.phase)*.025;}
  for(const p of w.pickupDecor){p.g.rotation.y=time*1.6;p.g.position.y=p.base+Math.sin(time*2+p.phase)*.12;}
  if(w.detailGroup)w.detailGroup.visible=settings.effects;
}
