import * as T from "../../vendor/three.module.js";
import { GLTFLoader } from "../../vendor/GLTFLoader.js";

const TEX={
  Dark:new URL("../../assets/openfire/prototype/Dark/texture_09.png",import.meta.url).href,
  Orange:new URL("../../assets/openfire/prototype/Orange/texture_13.png",import.meta.url).href,
  Light:new URL("../../assets/openfire/prototype/Light/texture_13.png",import.meta.url).href,
  Purple:new URL("../../assets/openfire/prototype/Purple/texture_13.png",import.meta.url).href,
  Green:new URL("../../assets/openfire/prototype/Green/texture_13.png",import.meta.url).href,
};
const CRATES={
  medium:new URL("../../assets/openfire/crates/crate-medium.glb",import.meta.url).href,
  wide:new URL("../../assets/openfire/crates/crate-wide.glb",import.meta.url).href,
  small:new URL("../../assets/openfire/crates/crate-small.glb",import.meta.url).href,
};
const VEHICLES=[
  new URL("../../assets/openfire/vehicles/suv.glb",import.meta.url).href,
  new URL("../../assets/openfire/vehicles/sedan.glb",import.meta.url).href,
  new URL("../../assets/openfire/vehicles/hatchback-sports.glb",import.meta.url).href,
  new URL("../../assets/openfire/vehicles/race-future.glb",import.meta.url).href,
];
const loader=new GLTFLoader(), textures=new Map(), models=new Map();
const fallback={Dark:0x42464b,Orange:0xc66f31,Light:0xd6d3ca,Purple:0x76598f,Green:0x5e845a};

function texture(theme){
  if(textures.has(theme))return textures.get(theme);
  const t=new T.TextureLoader().load(TEX[theme]);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;textures.set(theme,t);return t;
}
function material(theme,size){
  const map=texture(theme).clone();map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(Math.max(.01,size.x*.5),Math.max(.01,size.z*.5));map.colorSpace=T.SRGBColorSpace;map.needsUpdate=true;
  return new T.MeshStandardMaterial({color:0xffffff,map,roughness:1,metalness:0});
}
function box(w,size,pos,theme="Dark",solid=true,rotation=null){
  const m=new T.Mesh(new T.BoxGeometry(size.x,size.y,size.z),material(theme,size));m.position.copy(pos);if(rotation)m.rotation.set(rotation.x,rotation.y,rotation.z);m.castShadow=solid;m.receiveShadow=true;w.root.add(m);
  if(solid){w.physics.add(m);w.surfaces.push(m);}return m;
}
function collider(w,size,pos){
  const m=new T.Mesh(new T.BoxGeometry(size.x,size.y,size.z),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));m.position.copy(pos);m.visible=false;w.root.add(m);w.physics.add(m);return m;
}
function floor(w,sx,sz,theme="Dark"){box(w,new T.Vector3(sx,1,sz),new T.Vector3(0,-.5,0),theme);}
function wall(w,size,pos,theme="Orange"){box(w,size,pos,theme);}
function cover(w,pos,theme="Green"){box(w,new T.Vector3(2,1.4,2),pos.clone().add(new T.Vector3(0,.7,0)),theme);w.node(pos.x,.05,pos.z,"COVER");}
function ramp(w,size,pos,angleDeg,theme="Purple"){
  const visual=box(w,size,pos,theme,false,new T.Vector3(T.MathUtils.degToRad(angleDeg),0,0));w.surfaces.push(visual);
  const rise=Math.abs(Math.sin(T.MathUtils.degToRad(angleDeg))*size.z),steps=Math.max(2,Math.ceil(rise/.32));
  for(let i=0;i<steps;i++){const f=(i+.5)/steps,z=pos.z+(f-.5)*size.z*Math.cos(T.MathUtils.degToRad(angleDeg)),h=(i+1)/steps*rise;collider(w,new T.Vector3(size.x,h,Math.max(.2,size.z/steps+.12)),new T.Vector3(pos.x,h*.5,z));w.node(pos.x,h+.03,z,"HIGH_GROUND");}
}
function slope(w,bottom,top,width=4,theme="Purple"){
  const d=top.clone().sub(bottom),horiz=Math.hypot(d.x,d.z),run=Math.hypot(horiz,d.y);if(run<.01)return;
  const fwd=d.clone().normalize(),right=new T.Vector3().crossVectors(T.Object3D.DEFAULT_UP,fwd);if(right.length()<.001)right.set(1,0,0);else right.normalize();const up=new T.Vector3().crossVectors(fwd,right).normalize();
  const basis=new T.Matrix4().makeBasis(right,up,fwd),m=new T.Mesh(new T.BoxGeometry(width,.5,run),material(theme,new T.Vector3(width,.5,run)));m.position.copy(bottom).add(top).multiplyScalar(.5);m.quaternion.setFromRotationMatrix(basis);m.receiveShadow=true;m.castShadow=true;w.root.add(m);w.surfaces.push(m);
  const steps=Math.max(2,Math.ceil(Math.abs(d.y)/.32));for(let i=0;i<steps;i++){const f=(i+.5)/steps,topY=bottom.y+(i+1)/steps*d.y,cx=bottom.x+d.x*f,cz=bottom.z+d.z*f;collider(w,new T.Vector3(Math.abs(d.x)>Math.abs(d.z)?Math.max(.2,Math.abs(d.x)/steps+.12):width,Math.max(.05,topY-bottom.y),Math.abs(d.x)>Math.abs(d.z)?width:Math.max(.2,Math.abs(d.z)/steps+.12)),new T.Vector3(cx,(bottom.y+topY)*.5,cz));w.node(cx,topY+.03,cz,"HIGH_GROUND");}
}
function doorWall(w,axis,fixed,length,height,t,hasDoor,center,theme){
  const dw=3,dh=2.6;if(!hasDoor){axis==="x"?wall(w,new T.Vector3(length,height,t),new T.Vector3(center.x,height*.5,fixed),theme):wall(w,new T.Vector3(t,height,length),new T.Vector3(fixed,height*.5,center.z),theme);return;}
  const seg=(length-dw)*.5,off=dw*.5+seg*.5,lint=height-dh;
  if(axis==="x"){wall(w,new T.Vector3(seg,height,t),new T.Vector3(center.x-off,height*.5,fixed),theme);wall(w,new T.Vector3(seg,height,t),new T.Vector3(center.x+off,height*.5,fixed),theme);wall(w,new T.Vector3(dw,lint,t),new T.Vector3(center.x,dh+lint*.5,fixed),theme);}
  else{wall(w,new T.Vector3(t,height,seg),new T.Vector3(fixed,height*.5,center.z-off),theme);wall(w,new T.Vector3(t,height,seg),new T.Vector3(fixed,height*.5,center.z+off),theme);wall(w,new T.Vector3(t,lint,dw),new T.Vector3(fixed,dh+lint*.5,center.z),theme);}
}
function building(w,center,width,depth,height,door="south",theme="Light"){
  const t=.4,hw=width*.5,hd=depth*.5;doorWall(w,"x",center.z-hd,width,height,t,door==="south",center,theme);doorWall(w,"x",center.z+hd,width,height,t,door==="north",center,theme);doorWall(w,"z",center.x-hw,depth,height,t,door==="west",center,theme);doorWall(w,"z",center.x+hw,depth,height,t,door==="east",center,theme);box(w,new T.Vector3(width+t,.4,depth+t),new T.Vector3(center.x,center.y+height+.2,center.z),theme);w.node(center.x,center.y+.05,center.z,"COVER");w.node(center.x,center.y+height+.42,center.z,"HIGH_GROUND");
}
function loadModel(url){
  if(!models.has(url))models.set(url,new Promise((resolve,reject)=>loader.load(url,g=>resolve(g.scene),undefined,reject)));return models.get(url);
}
function prop(w,url,pos,scale=1,yaw=0){
  loadModel(url).then(src=>{if(!w.root?.parent)return;const o=src.clone(true);o.position.copy(pos);o.scale.setScalar(scale);o.rotation.y=T.MathUtils.degToRad(yaw);o.traverse(x=>{if(x.isMesh){x.geometry=x.geometry?.clone?.()||x.geometry;x.material=Array.isArray(x.material)?x.material.map(m=>m.clone()):x.material?.clone?.()||x.material;x.castShadow=true;x.receiveShadow=true;w.surfaces.push(x);}});w.root.add(o);}).catch(()=>{});
}
function crate(w,type,pos,scale=1.6){prop(w,CRATES[type],pos,scale);collider(w,new T.Vector3(.9*scale,.9*scale,.9*scale),pos.clone().add(new T.Vector3(0,.45*scale,0)));w.node(pos.x,.05,pos.z,"COVER");}
function vehicle(w,pos,yaw,index){
  const root=new T.Group();root.position.copy(pos).add(new T.Vector3(0,.6,0));root.rotation.y=T.MathUtils.degToRad(yaw);w.root.add(root);loadModel(VEHICLES[index%4]).then(src=>{if(!root.parent)return;const o=src.clone(true);o.scale.setScalar(1.9);o.position.y=-.57;o.traverse(x=>{if(x.isMesh){x.geometry=x.geometry?.clone?.()||x.geometry;x.material=Array.isArray(x.material)?x.material.map(m=>m.clone()):x.material?.clone?.()||x.material;x.castShadow=true;x.receiveShadow=true;w.surfaces.push(x);}});root.add(o);}).catch(()=>{});const c=new T.Mesh(new T.BoxGeometry(2.6,1.2,4.9),new T.MeshBasicMaterial({transparent:true,opacity:0}));c.position.copy(pos).add(new T.Vector3(0,1.3,0));c.rotation.y=root.rotation.y;c.visible=false;w.root.add(c);w.physics.add(c);w.node(pos.x,.05,pos.z,"COVER");
}
function helicopter(w,pos,yaw){
  const g=new T.Group();g.position.copy(pos).add(new T.Vector3(0,.8,0));g.rotation.y=T.MathUtils.degToRad(yaw);const body=new T.Group();body.scale.setScalar(1.5);g.add(body);w.root.add(g);const mat=new T.MeshLambertMaterial({color:0x334739}),dark=new T.MeshLambertMaterial({color:0x1f2124}),glass=new T.MeshLambertMaterial({color:0x4d7399});
  const b=(size,p,m,parent=body)=>{const x=new T.Mesh(new T.BoxGeometry(...size),m);x.position.set(...p);parent.add(x);return x;};
  b([1.8,1.4,3],[0,.3,-.2],mat);b([1.6,1,1.2],[0,.5,1.3],glass);b([.4,.4,2.6],[0,.6,-2.6],mat);b([.1,1,.6],[0,.9,-3.6],mat);b([2,.12,.25],[-1,-.4,.2],dark);b([2,.12,.25],[1,-.4,.2],dark);b([.12,.5,2],[-.7,-.15,.2],dark);b([.12,.5,2],[.7,-.15,.2],dark);
  const rotor=new T.Group();rotor.position.set(0,1.15,-.2);body.add(rotor);b([.25,.06,7],[0,0,0],dark,rotor);b([7,.06,.25],[0,0,0],dark,rotor);b([.15,.4,.15],[0,.95,-.2],dark);const tail=new T.Group();tail.position.set(.15,.7,-3.7);body.add(tail);b([.05,1.6,.12],[0,0,0],dark,tail);w.mapAnimated.push({rotor,tail});
  const c=new T.Mesh(new T.BoxGeometry(3,2.4,7.5),new T.MeshBasicMaterial({transparent:true,opacity:0}));c.position.copy(pos).add(new T.Vector3(0,1.25,-.3));c.rotation.y=g.rotation.y;c.visible=false;w.root.add(c);w.physics.add(c);w.node(pos.x,.05,pos.z,"COVER");
}
function perimeter(w,s,h,t=1){wall(w,new T.Vector3(s,h,t),new T.Vector3(0,h*.5,-s*.5),"Orange");wall(w,new T.Vector3(s,h,t),new T.Vector3(0,h*.5,s*.5),"Orange");wall(w,new T.Vector3(t,h,s),new T.Vector3(-s*.5,h*.5,0),"Orange");wall(w,new T.Vector3(t,h,s),new T.Vector3(s*.5,h*.5,0),"Orange");}
function spawns(w,pts){for(const p of pts){const v=new T.Vector3(...p);w.spawns.push(v);w.node(v.x,v.y+.05,v.z,"FLANK");}}
function patrolGrid(w,minX,maxX,minZ,maxZ,step=10){
  for(let x=minX;x<=maxX;x+=step)for(let z=minZ;z<=maxZ;z+=step){const p=new T.Vector3(x,.05,z);let blocked=false;for(const b of w.physics.query(p,.5))if(b.containsPoint(new T.Vector3(x,1,z))){blocked=true;break;}if(!blocked)w.node(x,.05,z,"PATROL");}
}
function rings(w,pts){w.checkpoints=pts.map((p,i)=>({p:new T.Vector3(...p),label:["SPRINT","PULO","DASH","GRAPPLE","GLIDE","COMBO • CHEGADA"][i],action:["sprint","jump","dash","grapple","glide","combo"][i]}));const mat=new T.MeshBasicMaterial({color:0x8ff0dd});w.rings=w.checkpoints.map(c=>{const r=new T.Mesh(new T.TorusGeometry(1.3,.09,6,24),mat);r.position.copy(c.p);r.visible=false;w.root.add(r);return r;});}
function finish(w,bounds,highs=[]){
  w.aiBounds={x:bounds[0]*.5-.8,z:bounds[1]*.5-.8};w.waterZones=[];w.voidStartY=-8;w.voidSeconds=4;w.spawnYaw=Math.PI*.75;w.courseYaw=-Math.PI/2;
  const a=w.spawns[0]||new T.Vector3(0,.05,0);w.trainingSpawn=a.clone();w.trainingYaw=0;w.trainingTargets=[...highs,...w.spawns.slice(1)].slice(0,7).map(v=>v.clone?v.clone():new T.Vector3(...v));
  while(w.trainingTargets.length<7)w.trainingTargets.push(new T.Vector3((w.trainingTargets.length-3)*4,.05,0));
  w.courseSpawn=a.clone();const sx=bounds[0]*.35,sz=bounds[1]*.35;rings(w,[[-sx,1,sz],[-sx*.5,1,sz],[0,1,sz*.65],[sx*.35,Math.min(6,Math.max(2,(highs[0]?.y||2))),0],[sx*.65,Math.min(5,Math.max(1,(highs[1]?.y||2))),-sz*.35],[sx,1,-sz]]);
  w.regions=[["CENTRO",0,.05,0],["NORTE",0,.05,-bounds[1]*.32],["SUL",0,.05,bounds[1]*.32],["OESTE",-bounds[0]*.32,.05,0],["LESTE",bounds[0]*.32,.05,0]];
  patrolGrid(w,-bounds[0]*.42,bounds[0]*.42,-bounds[1]*.42,bounds[1]*.42,bounds[0]>200?14:10);
}
function arena(w){floor(w,44,44);perimeter(w,44,5);box(w,new T.Vector3(10,2,10),new T.Vector3(0,1,0),"Purple");ramp(w,new T.Vector3(4,.5,6),new T.Vector3(0,1,8),-22);ramp(w,new T.Vector3(4,.5,6),new T.Vector3(0,1,-8),22);[[-12,-12],[12,-12],[-12,12],[12,12],[-16,0],[16,0],[0,-16],[0,16],[-7,6],[7,-6]].forEach(([x,z])=>cover(w,new T.Vector3(x,0,z)));crate(w,"medium",new T.Vector3(-10,0,8));crate(w,"wide",new T.Vector3(9,0,9));crate(w,"small",new T.Vector3(14,0,-3));spawns(w,[[-18,.05,-18],[18,.05,-18],[-18,.05,18],[18,.05,18],[0,.05,-19],[0,.05,19],[-19,.05,0],[19,.05,0]]);finish(w,[44,44],[new T.Vector3(0,2.1,0)]);}
function facility(w){floor(w,70,50);wall(w,new T.Vector3(70,5,1),new T.Vector3(0,2.5,-25),"Orange");wall(w,new T.Vector3(70,5,1),new T.Vector3(0,2.5,25),"Orange");wall(w,new T.Vector3(1,5,50),new T.Vector3(-35,2.5,0),"Orange");wall(w,new T.Vector3(1,5,50),new T.Vector3(35,2.5,0),"Orange");wall(w,new T.Vector3(1,5,30),new T.Vector3(-12,2.5,-10),"Light");wall(w,new T.Vector3(1,5,18),new T.Vector3(12,2.5,8),"Light");wall(w,new T.Vector3(24,5,1),new T.Vector3(0,2.5,-6),"Light");[[-25,15],[-20,5],[-28,-10],[0,12],[5,0],[-4,16],[24,-14],[28,0],[20,-18]].forEach(([x,z])=>cover(w,new T.Vector3(x,0,z)));crate(w,"medium",new T.Vector3(-26,0,10));crate(w,"wide",new T.Vector3(2,0,6));crate(w,"small",new T.Vector3(26,0,-10));spawns(w,[[-30,.05,18],[-28,.05,20],[-32,.05,16],[-30,.05,14],[0,.05,18],[6,.05,-18],[-2,.05,-16],[26,.05,14],[30,.05,-16],[22,.05,4],[10,.05,20],[18,.05,-10]]);finish(w,[70,50]);}
function highlands(w){floor(w,60,60);perimeter(w,60,7);box(w,new T.Vector3(20,2,20),new T.Vector3(0,1,0),"Purple");box(w,new T.Vector3(13,2,13),new T.Vector3(0,3,0),"Purple");box(w,new T.Vector3(7,2,7),new T.Vector3(0,5,0),"Light");slope(w,new T.Vector3(0,0,16),new T.Vector3(0,2,9),5);slope(w,new T.Vector3(9,2,0),new T.Vector3(5,4,0),4);slope(w,new T.Vector3(0,4,-6),new T.Vector3(0,6,-2.5),3.5);box(w,new T.Vector3(10,3,10),new T.Vector3(-20,1.5,-20),"Light");box(w,new T.Vector3(10,3,10),new T.Vector3(20,1.5,20),"Light");slope(w,new T.Vector3(-20,0,-10),new T.Vector3(-20,3,-15.5),4);slope(w,new T.Vector3(20,0,10),new T.Vector3(20,3,15.5),4);[[-16,8],[16,-8],[-8,-18],[8,18]].forEach(([x,z])=>cover(w,new T.Vector3(x,0,z)));crate(w,"medium",new T.Vector3(-14,0,-6));crate(w,"wide",new T.Vector3(13,0,6));spawns(w,[[-24,.05,0],[24,.05,0],[0,.05,-24],[0,.05,24],[-22,.05,22],[22,.05,-22],[-20,3.1,-20],[20,3.1,20],[0,6.1,0]]);finish(w,[60,60],[new T.Vector3(0,6.1,0),new T.Vector3(-20,3.1,-20),new T.Vector3(20,3.1,20)]);}
function warehouse(w){floor(w,50,50);perimeter(w,50,6);for(let gx=-2;gx<=2;gx++)for(let gz=-2;gz<=2;gz++)if((gx+gz)%2===0)box(w,new T.Vector3(4,4,4),new T.Vector3(gx*9,2,gz*9),"Light");[[-4,0],[4,0],[0,-9],[0,9]].forEach(([x,z])=>cover(w,new T.Vector3(x,0,z)));crate(w,"medium",new T.Vector3(-9,0,4));crate(w,"wide",new T.Vector3(9,0,-4));crate(w,"small",new T.Vector3(4,0,9));spawns(w,[[-20,.05,-20],[20,.05,20],[-20,.05,20],[20,.05,-20],[0,.05,-21],[0,.05,21],[-21,.05,0],[21,.05,0]]);finish(w,[50,50]);}
function ruins(w){floor(w,56,56);perimeter(w,56,6);box(w,new T.Vector3(14,2.5,14),new T.Vector3(0,1.25,0),"Purple");slope(w,new T.Vector3(0,0,15),new T.Vector3(0,2.5,8),5);slope(w,new T.Vector3(0,0,-15),new T.Vector3(0,2.5,-8),5);wall(w,new T.Vector3(9,3,1),new T.Vector3(-16,1.5,8),"Light");wall(w,new T.Vector3(1,3,9),new T.Vector3(-10,1.5,-14),"Light");wall(w,new T.Vector3(9,3,1),new T.Vector3(16,1.5,-8),"Light");wall(w,new T.Vector3(1,3,9),new T.Vector3(12,1.5,14),"Light");wall(w,new T.Vector3(7,3,1),new T.Vector3(-18,1.5,-10),"Light");[[-8,0],[8,0],[0,20],[0,-20],[-20,18],[20,-18]].forEach(([x,z])=>cover(w,new T.Vector3(x,0,z)));crate(w,"medium",new T.Vector3(-14,0,-4));crate(w,"wide",new T.Vector3(14,0,4));spawns(w,[[-22,.05,-22],[22,.05,22],[-22,.05,22],[22,.05,-22],[0,.05,-24],[0,.05,24],[-24,.05,0],[24,.05,0]]);finish(w,[56,56],[new T.Vector3(0,2.6,0)]);}
function outpost(w){floor(w,130,130);perimeter(w,130,8);building(w,new T.Vector3(-30,0,-30),16,14,4.5,"east");building(w,new T.Vector3(35,0,-28),16,14,4.5,"west");building(w,new T.Vector3(0,0,32),18,16,5,"south");building(w,new T.Vector3(-42,0,28),14,12,4,"north");box(w,new T.Vector3(20,3,20),new T.Vector3(42,1.5,42),"Purple");slope(w,new T.Vector3(42,0,28),new T.Vector3(42,3,33),5);box(w,new T.Vector3(16,2.5,16),new T.Vector3(-46,1.25,-46),"Purple");slope(w,new T.Vector3(-46,0,-36),new T.Vector3(-46,2.5,-40),5);[[-10,10],[12,-8],[0,0],[20,20],[-20,-8],[8,22],[-32,6],[28,-42],[-12,-40],[48,-10],[-50,8],[18,48]].forEach(([x,z])=>cover(w,new T.Vector3(x,0,z)));crate(w,"medium",new T.Vector3(-8,0,-8),1.8);crate(w,"wide",new T.Vector3(10,0,10),1.8);[[-12,-12,30],[14,6,120],[2,-38,200],[-38,38,320]].forEach((v,i)=>vehicle(w,new T.Vector3(v[0],0,v[1]),v[2],i));helicopter(w,new T.Vector3(0,0,12),180);helicopter(w,new T.Vector3(-50,0,-10),90);spawns(w,[[-55,.05,-55],[55,.05,55],[-55,.05,55],[55,.05,-55],[0,.05,-58],[0,.05,58],[-58,.05,0],[58,.05,0]]);finish(w,[130,130],[new T.Vector3(42,3.1,42),new T.Vector3(-46,2.6,-46)]);}
function badlands(w){floor(w,140,140);perimeter(w,140,8);box(w,new T.Vector3(24,2,24),new T.Vector3(0,1,0),"Purple");building(w,new T.Vector3(0,2,0),16,16,5,"south");slope(w,new T.Vector3(0,0,16),new T.Vector3(0,2,11),6);const rocks=[[-40,-20],[38,24],[-24,40],[44,-36],[-50,30],[20,-48],[-30,-44],[50,8]];for(const [x,z] of rocks){box(w,new T.Vector3(5,4,5),new T.Vector3(x,2,z),"Dark");box(w,new T.Vector3(3,2.5,3),new T.Vector3(x+3,1.25,z+2),"Dark");cover(w,new T.Vector3(x-3,0,z-2));}crate(w,"medium",new T.Vector3(-14,0,10),1.8);crate(w,"wide",new T.Vector3(16,0,-12),1.8);[[-16,16,45],[18,-14,200],[-40,-16,90],[40,20,270]].forEach((v,i)=>vehicle(w,new T.Vector3(v[0],0,v[1]),v[2],i));helicopter(w,new T.Vector3(20,0,0),0);helicopter(w,new T.Vector3(-46,0,40),135);spawns(w,[[-60,.05,-60],[60,.05,60],[-60,.05,60],[60,.05,-60],[0,.05,-62],[0,.05,62],[-62,.05,0],[62,.05,0]]);finish(w,[140,140],[new T.Vector3(0,7.2,0)]);}
function wasteland(w){floor(w,440,440);perimeter(w,440,12,2);box(w,new T.Vector3(40,3,40),new T.Vector3(0,1.5,0),"Purple");building(w,new T.Vector3(0,3,0),22,22,6,"south");slope(w,new T.Vector3(0,0,26),new T.Vector3(0,3,18),8);const cs=[[-120,-120,"south"],[120,120,"north"],[-120,120,"east"],[120,-120,"west"],[0,-150,"south"],[0,150,"north"],[-150,0,"east"],[150,0,"west"]];for(const [x,z,d] of cs){building(w,new T.Vector3(x,0,z),16,14,5,d);building(w,new T.Vector3(x+22,0,z+8),12,12,4,"south");cover(w,new T.Vector3(x-9,0,z+9));crate(w,"medium",new T.Vector3(x+9,0,z-9),1.8);}const rocks=[[-60,-30],[70,40],[-40,80],[80,-70],[-90,60],[50,-120],[-70,-90],[100,20],[30,110],[-30,-160],[170,-40],[-170,50]];for(const [x,z] of rocks){box(w,new T.Vector3(7,5,7),new T.Vector3(x,2.5,z),"Dark");box(w,new T.Vector3(4,3,4),new T.Vector3(x+4,1.5,z+3),"Dark");cover(w,new T.Vector3(x-4,0,z-3));}for(let gx=-7;gx<=7;gx++)for(let gz=-7;gz<=7;gz++){if((gx+gz)%3!==0)continue;const x=gx*28,z=gz*28;if(Math.hypot(x,z)<32||Math.abs(x)>200||Math.abs(z)>200)continue;cover(w,new T.Vector3(x,0,z));}const cars=[[-50,50],[50,-50],[-110,-40],[110,40],[-40,140],[40,-140],[150,-110],[-150,110]];cars.forEach((p,i)=>vehicle(w,new T.Vector3(p[0],0,p[1]),i*45,i));helicopter(w,new T.Vector3(-80,0,0),0);helicopter(w,new T.Vector3(80,0,0),180);helicopter(w,new T.Vector3(0,0,90),90);const pts=[];for(let i=0;i<20;i++){const a=Math.PI*2*i/20,r=165+(i%2===0?30:0);pts.push([Math.cos(a)*r,.05,Math.sin(a)*r]);}spawns(w,pts);finish(w,[440,440],[new T.Vector3(0,9.2,0)]);}

const BUILDERS={arena,facility,highlands,warehouse,ruins,outpost,badlands,wasteland};
export const OPENFIRE_MAP_IDS=Object.freeze(Object.keys(BUILDERS));
export function buildOpenFireMap(w,id){w.mapAnimated=[];BUILDERS[id](w);}
export function animateOpenFireMap(w,time){for(const a of w.mapAnimated||[]){a.rotor.rotation.y=time*30;a.tail.rotation.x=time*40;}}
