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
const textureLoader=new T.TextureLoader();
const gltfLoader=new GLTFLoader();
const baseTextures=new Map();

function baseTexture(theme){
  if(baseTextures.has(theme))return baseTextures.get(theme);
  const tex=textureLoader.load(TEX[theme]);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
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
function visualMat(color,emissive=0,opacity=1){
  return new T.MeshStandardMaterial({
    color,
    emissive:emissive||0x000000,
    emissiveIntensity:emissive?0.45:0,
    roughness:.72,
    metalness:.05,
    transparent:opacity<1,
    opacity,
    depthWrite:opacity>=1,
  });
}
function visualBox(w,size,pos,color,emissive=0,opacity=1){
  const mesh=new T.Mesh(new T.BoxGeometry(size.x,size.y,size.z),visualMat(color,emissive,opacity));
  mesh.position.copy(pos);mesh.receiveShadow=true;w.root.add(mesh);return mesh;
}
function buildingPolish(w,center,width,depth,height,doorSide,theme){
  const hw=width*.5,hd=depth*.5,accent=theme==="Purple"?0xbba3da:0x9fb6bc,roof=height+.43;
  visualBox(w,new T.Vector3(width+.22,.055,.07),new T.Vector3(center.x,roof,center.z-hd-.16),accent);
  visualBox(w,new T.Vector3(width+.22,.055,.07),new T.Vector3(center.x,roof,center.z+hd+.16),accent);
  visualBox(w,new T.Vector3(.07,.055,depth+.22),new T.Vector3(center.x-hw-.16,roof,center.z),accent);
  visualBox(w,new T.Vector3(.07,.055,depth+.22),new T.Vector3(center.x+hw+.16,roof,center.z),accent);
  const doorW=3,doorH=2.6,trim=.075;
  if(doorSide==="east"||doorSide==="west"){
    const x=center.x+(doorSide==="east"?hw+.215:-hw-.215);
    visualBox(w,new T.Vector3(trim,doorH,.12),new T.Vector3(x,doorH*.5,center.z-doorW*.5),accent);
    visualBox(w,new T.Vector3(trim,doorH,.12),new T.Vector3(x,doorH*.5,center.z+doorW*.5),accent);
    visualBox(w,new T.Vector3(trim,.12,doorW+.18),new T.Vector3(x,doorH,center.z),accent);
  }else{
    const z=center.z+(doorSide==="south"?-hd-.215:hd+.215);
    visualBox(w,new T.Vector3(.12,doorH,trim),new T.Vector3(center.x-doorW*.5,doorH*.5,z),accent);
    visualBox(w,new T.Vector3(.12,doorH,trim),new T.Vector3(center.x+doorW*.5,doorH*.5,z),accent);
    visualBox(w,new T.Vector3(doorW+.18,.12,trim),new T.Vector3(center.x,doorH,z),accent);
  }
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
  buildingPolish(w,center,width,depth,height,doorSide,theme);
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
  const edgeMat=new T.MeshBasicMaterial({color:0xc6b4dc,transparent:true,opacity:.88});
  for(const side of [-1,1]){
    const edge=new T.Mesh(new T.BoxGeometry(.07,.035,run),edgeMat);
    edge.position.copy(mesh.position).addScaledVector(right,side*(width*.5-.08)).addScaledVector(up,.285);
    edge.quaternion.copy(mesh.quaternion);w.root.add(edge);
  }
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
  const color=p.label.includes("EXPRESS")?0xffa85b:p.label.includes("CENTER")?0xc2a4ef:0x78f1df;
  const base=new T.Mesh(
    new T.CylinderGeometry(1.18,1.18,.09,28),
    new T.MeshStandardMaterial({color:0x17272c,roughness:.5,metalness:.28,emissive:color,emissiveIntensity:.16})
  );
  base.position.set(p.x,p.y+.055,p.z);w.root.add(base);
  const ring=new T.Mesh(new T.TorusGeometry(.84,.07,7,32),new T.MeshBasicMaterial({color,transparent:true,opacity:.95}));
  ring.rotation.x=-Math.PI/2;ring.position.set(p.x,p.y+.125,p.z);w.root.add(ring);
  const inner=new T.Mesh(new T.TorusGeometry(.47,.035,6,28),new T.MeshBasicMaterial({color,transparent:true,opacity:.58}));
  inner.rotation.x=-Math.PI/2;inner.position.set(p.x,p.y+.128,p.z);w.root.add(inner);
  const dir=new T.Vector2(p.velocity.x,p.velocity.z);
  if(dir.lengthSq()>.01){
    dir.normalize();
    const angle=Math.atan2(dir.x,dir.y);
    for(let i=0;i<3;i++){
      const stripe=new T.Mesh(new T.BoxGeometry(.5,.018,.085),new T.MeshBasicMaterial({color,transparent:true,opacity:.42+.16*i}));
      const d=1.45+i*.34;
      stripe.position.set(p.x+dir.x*d,p.y+.025,p.z+dir.y*d);
      stripe.rotation.y=angle;w.root.add(stripe);
    }
  }
  w.compoundAnimated.push({ring,inner,baseY:p.y+.125,innerY:p.y+.128,phase:p.x+p.z});
}
function addPad(w,x,z,vx,vy,vz,label,target){
  const p=w.pad(x,0,z,vx,vy,vz,label,target);addPadVisual(w,p);return p;
}
export function buildCompound(w){
  w.compoundAnimated=[];w.detailTextures=[];w.detailGroup=new T.Group();w.root.add(w.detailGroup);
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

  // Visual-only polish: plaza cross and rooftop corner marks. No collision/gameplay changes.
  const routeMat=new T.MeshBasicMaterial({color:0xdde7e8,transparent:true,opacity:.16,depthWrite:false});
  for(const [x,z,wid,dep] of [[0,-13,.08,10],[0,13,.08,10],[-13,0,10,.08],[13,0,10,.08]]){
    const mark=new T.Mesh(new T.BoxGeometry(wid,.012,dep),routeMat);
    mark.position.set(x,.018,z);w.root.add(mark);
  }
  const roofMarkMat=new T.MeshBasicMaterial({color:0x78f1df,transparent:true,opacity:.32});
  for(const [x,z,y] of [[-18,-18,4.43],[18,-18,4.43],[-18,18,4.43],[18,18,4.43],[0,0,5.43]]){
    for(const [dx,dz] of [[-1.8,-1.8],[1.8,-1.8],[-1.8,1.8],[1.8,1.8]]){
      const m=new T.Mesh(new T.BoxGeometry(.55,.018,.08),roofMarkMat);
      m.position.set(x+dx,y,z+dz);m.rotation.y=(dx*dz>0?Math.PI/4:-Math.PI/4);w.root.add(m);
    }
  }

  const spawnPts=[[-26,-26],[26,26],[-26,26],[26,-26],[0,-27],[0,27],[-18,-18],[18,18]];
  for(const [x,z] of spawnPts){w.spawns.push(new T.Vector3(x,.06,z));w.node(x,.06,z,"FLANK");}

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
  for(const a of w.compoundAnimated){
    a.ring.rotation.z=time*.9;
    a.inner.rotation.z=-time*.65;
    const bob=Math.sin(time*2.5+a.phase)*.018;
    a.ring.position.y=a.baseY+bob;
    a.inner.position.y=a.innerY-bob*.55;
  }
  if(w.detailGroup)w.detailGroup.visible=settings.effects;
}
