import * as T from "../../vendor/three.module.js";
import { attachExactMap } from "./ExactMapAssets.js";


const C={
 floor:[0x333842,.75,.1],hull:[0x999faa,.7,0],deck:[0x999faa,.7,0],ramp:[0x858c99,.7,0],
 bridge:[0x6b7887,.5,.4],crate:[0xe6852e,.6,0],cover:[0x4c617a,.6,.1],core:[0x1f242e,.35,.6],
 module:[0xa8adb8,.6,0],pillar:[0x9ea6b3,.5,.3],rib:[0x9ea6b3,.5,.3],beam:[0x404752,.45,.5],
 wall:[0x5b6470,.68,.08],slab:[0x707a85,.68,.08],column:[0x77818b,.55,.2],spire:[0x202a35,.4,.55],
 prop:[0x7e8790,.65,.05]
};
function mat(kind){
 if(kind==="trimCyan")return new T.MeshStandardMaterial({color:0x59e6ff,emissive:0x59e6ff,emissiveIntensity:2.6,roughness:.4});
 if(kind==="trimOrange")return new T.MeshStandardMaterial({color:0xff993f,emissive:0xff993f,emissiveIntensity:3,roughness:.4});
 if(kind==="glow")return new T.MeshStandardMaterial({color:0x66ebff,emissive:0x66ebff,emissiveIntensity:5,roughness:.3});
 const d=C[kind]||C.wall;return new T.MeshStandardMaterial({color:d[0],roughness:d[1],metalness:d[2]});
}
function proxyMaterial(){return new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false,side:T.DoubleSide});}
function physicsProxy(w,size,pos){
 const m=new T.Mesh(new T.BoxGeometry(Math.max(.02,size.x),Math.max(.02,size.y),Math.max(.02,size.z)),proxyMaterial());
 m.position.copy(pos);m.visible=false;m.userData.physicsProxy=true;w.root.add(m);w.physics.add(m);return m;
}
function rampProxy(w,size,pos,rot){
 const m=new T.Mesh(new T.BoxGeometry(size.x,size.y,size.z),proxyMaterial());
 m.position.copy(pos);m.rotation.set(rot.x,rot.y,rot.z);m.visible=false;m.userData.physicsProxy=true;w.root.add(m);w.surfaces.push(m);m.updateMatrixWorld(true);
 const geo=m.geometry;geo.computeBoundingBox();const bb=geo.boundingBox,sz=bb.getSize(new T.Vector3()),center=bb.getCenter(new T.Vector3());
 const q=m.getWorldQuaternion(new T.Quaternion()),ax=new T.Vector3(1,0,0).applyQuaternion(q),ay=new T.Vector3(0,1,0).applyQuaternion(q),az=new T.Vector3(0,0,1).applyQuaternion(q);
 const useZ=Math.abs(az.y)>=Math.abs(ax.y),run=useZ?sz.z:sz.x,width=useZ?sz.x:sz.z,local=useZ?new T.Vector3(0,0,1):new T.Vector3(1,0,0);
 const p0=center.clone().addScaledVector(local,-run*.5).applyMatrix4(m.matrixWorld),p1=center.clone().addScaledVector(local,run*.5).applyMatrix4(m.matrixWorld),up=ay.normalize().multiplyScalar(sz.y*.5);
 let low=p0.clone().add(up),high=p1.clone().add(up);if(low.y>high.y)[low,high]=[high,low];
 const targeted=w.id==="spire"||w.id==="foundry";
 const dx0=high.x-low.x,dz0=high.z-low.z,rise0=high.y-low.y,nodes=12;
 if(targeted){
   for(let i=0;i<=nodes;i++){const f=i/nodes;w.node(low.x+dx0*f,low.y+rise0*f+.03,low.z+dz0*f,"HIGH_GROUND");}
   return m;
 }
 w.physics.addSlope(low,high,width);
 // Other maps keep their existing collision behavior unchanged.
 const h=new T.Vector3(high.x-low.x,0,high.z-low.z),hLen=h.length(),dir=hLen>.001?h.multiplyScalar(1/hLen):new T.Vector3(0,0,1);
 const yaw=Math.atan2(dir.x,dir.z),segments=Math.max(4,Math.ceil(hLen/.7)),baseY=Math.min(low.y,high.y)-.06,rise=high.y-low.y;
 for(let i=0;i<segments;i++){
   const f=(i+.5)/segments,topY=low.y+rise*f-.16,height=topY-baseY;
   if(height<=.06)continue;
   const c=low.clone().lerp(high,f);c.y=baseY+height*.5;
   const proxy=new T.Mesh(new T.BoxGeometry(width+.16,height,hLen/segments+.12),proxyMaterial());
   proxy.position.copy(c);proxy.rotation.y=yaw;proxy.visible=false;proxy.userData.physicsProxy=true;w.root.add(proxy);w.physics.add(proxy);
 }
 const dx=high.x-low.x,dz=high.z-low.z;for(let i=0;i<=segments;i++){const f=i/segments;w.node(low.x+dx*f,low.y+rise*f+.03,low.z+dz*f,"HIGH_GROUND");}
 return m;
}
function box(w,kind,pos,size,rotDeg=new T.Vector3(),collision=true,_visible=true){
 if(!collision)return null;
 const rot=new T.Vector3(T.MathUtils.degToRad(rotDeg.x||0),T.MathUtils.degToRad(rotDeg.y||0),T.MathUtils.degToRad(rotDeg.z||0));
 if(kind==="ramp")return rampProxy(w,size,pos,rot);
 const m=new T.Mesh(new T.BoxGeometry(size.x,size.y,size.z),proxyMaterial());m.position.copy(pos);m.rotation.set(rot.x,rot.y,rot.z);m.visible=false;m.userData.physicsProxy=true;w.root.add(m);w.physics.add(m);w.surfaces.push(m);return m;
}
function addKit(_w,_name,_matrix){}
function matrixAxes(x,y,z,p){const m=new T.Matrix4().makeBasis(x,y,z);m.setPosition(p);return m;}
function scaledMatrix(s,p){return matrixAxes(new T.Vector3(s.x,0,0),new T.Vector3(0,s.y,0),new T.Vector3(0,0,s.z),p);}
function yawMatrix(rad,p){const q=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),rad),m=new T.Matrix4().makeRotationFromQuaternion(q);m.setPosition(p);return m;}
function tile(w,name,x0,x1,z0,z1,y){
 const nx=Math.ceil((x1-x0)/4-.001),nz=Math.ceil((z1-z0)/4-.001),ww=(x1-x0)/nx,dd=(z1-z0)/nz;
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++)addKit(w,name,scaledMatrix(new T.Vector3(ww/4,1,dd/4),new T.Vector3(x0+ww*(i+.5),y+.003,z0+dd*(j+.5))));
}
function rampPieces(w,top,downhill,width){
 const side=new T.Vector3().crossVectors(new T.Vector3(0,1,0),downhill);
 for(let k=0;k<2;k++)for(const j of [-1,1]){const p=top.clone().addScaledVector(downhill,4*k).addScaledVector(side,width/4*j).add(new T.Vector3(0,-2-2*k,0));addKit(w,"megakit/Platform_Ramp_4",matrixAxes(side.clone().multiplyScalar(width/4),new T.Vector3(0,1,0),downhill,p));}
}
function doorPiece(w,at,normal,height){
 const x=new T.Vector3().crossVectors(new T.Vector3(0,1,0),normal);addKit(w,"megakit/Door_Frame_Square",matrixAxes(x,new T.Vector3(0,height/5,0),normal,at));
}
function clad(w,centre,size,hullX=35,hullZ=27){
 const alongX=size.x>size.z,length=alongX?size.x:size.z,t=alongX?new T.Vector3(1,0,0):new T.Vector3(0,0,1),n0=alongX?new T.Vector3(0,0,1):new T.Vector3(1,0,0),hull=Math.abs(centre.x)>hullX||Math.abs(centre.z)>hullZ,top=centre.y+size.y*.5,count=Math.ceil(length/4-.001),seg=length/count;
 for(const n of [n0,n0.clone().multiplyScalar(-1)]){
  if(hull&&n.dot(centre)>0)continue;const face=centre.clone().addScaledVector(n,(alongX?size.z:size.x)*.5);const cross=new T.Vector3().crossVectors(new T.Vector3(0,1,0),t),tt=n.equals(cross)?t:t.clone().multiplyScalar(-1);
  for(let i=0;i<count;i++){const p=face.clone().addScaledVector(t,-length*.5+seg*(i+.5));p.y=0;const origin=p.clone().addScaledVector(n,2.01);addKit(w,hull?"megakit/WallAstra_Straight":"megakit/WallAstra_Straight_Flat",matrixAxes(n,new T.Vector3(0,1,0),tt.clone().multiplyScalar(seg/4),origin));if(hull)addKit(w,"megakit/TopAstra_Straight",matrixAxes(n,new T.Vector3(0,1,0),tt.clone().multiplyScalar(seg/4),origin));else if(top>3.01)addKit(w,"megakit/ShortWall_Metal2_Straight",matrixAxes(n,new T.Vector3(0,(top-3)/2,0),tt.clone().multiplyScalar(seg/4),origin.clone().add(new T.Vector3(0,3,0))));}
 }
}
function addLight(_w,_pos,_color,_intensity,_range){}
function addSpawns(w,pts){for(const p of pts){w.spawns.push(p.clone());w.node(p.x,p.y,p.z,"FLANK");}}
function addPadVisual(w,p){
 const color=0x9973ff,baseColor=0x382473;
 const root=new T.Group();root.position.copy(p);w.root.add(root);
 const disc=new T.Mesh(new T.CylinderGeometry(.72,.72,.04,24),new T.MeshStandardMaterial({color:baseColor,emissive:color,emissiveIntensity:.7,roughness:.45,metalness:.12}));disc.position.y=.02;root.add(disc);
 const rim=new T.Mesh(new T.TorusGeometry(.58,.07,6,32),new T.MeshBasicMaterial({color,transparent:true,opacity:.9}));rim.rotation.x=-Math.PI/2;rim.scale.y=.4;rim.position.y=.05;root.add(rim);
 const dir=(p.target||new T.Vector3(p.x,p.y,p.z-1)).clone().sub(p).setY(0).normalize();
 const arrow=new T.Mesh(new T.ConeGeometry(.22,.62,3),new T.MeshBasicMaterial({color:0xeee0ff}));arrow.rotation.x=-Math.PI/2;arrow.rotation.z=-Math.atan2(dir.x,dir.z);arrow.position.set(dir.x*.12,.065,dir.z*.12);root.add(arrow);
 const rings=[];for(let i=0;i<3;i++){const r=new T.Mesh(new T.TorusGeometry(.48,.035,6,32),new T.MeshBasicMaterial({color,transparent:true,opacity:.65}));r.rotation.x=-Math.PI/2;root.add(r);rings.push(r);}
 const light=new T.PointLight(color,1.2,3);light.position.y=.5;root.add(light);
 w.mapAnimated.push({type:"pad",root,disc,rings,phase:(p.x+p.z)*.07});
}
function padTo(w,pos,target,label){const t=.9,g=24,dx=target.x-pos.x,dz=target.z-pos.z,dy=target.y-pos.y,vy=(dy+.5*g*t*t)/t;const p=w.pad(pos.x,pos.y,pos.z,dx/t,vy,dz/t,label,target);p.radius=1;addPadVisual(w,p);return p;}
function finish(w,bounds,highs=[]){
 w.aiBounds={x:bounds[0]*.5-.8,z:bounds[1]*.5-.8};w.waterZones=[];w.voidStartY=-8;w.voidSeconds=4;w.spawnYaw=Math.PI*.75;w.courseYaw=-Math.PI/2;const a=w.spawns[0]||new T.Vector3(0,.05,0);w.trainingSpawn=a.clone();w.trainingYaw=0;w.trainingTargets=[...highs,...w.spawns.slice(1)].slice(0,7).map(v=>v.clone());while(w.trainingTargets.length<7)w.trainingTargets.push(new T.Vector3((w.trainingTargets.length-3)*4,.05,0));w.courseSpawn=a.clone();const sx=bounds[0]*.34,sz=bounds[1]*.34;const pts=[[-sx,1,sz],[-sx*.5,1,sz],[0,1,sz*.65],[sx*.25,Math.min(6,highs[0]?.y||2),0],[sx*.65,Math.min(5,highs[1]?.y||2),-sz*.35],[sx,1,-sz]];w.checkpoints=pts.map((p,i)=>({p:new T.Vector3(...p),label:["SPRINT","PULO","DASH","GRAPPLE","GLIDE","COMBO • CHEGADA"][i],action:["sprint","jump","dash","grapple","glide","combo"][i]}));const rm=new T.MeshBasicMaterial({color:0x66eaff});w.rings=w.checkpoints.map(c=>{const r=new T.Mesh(new T.TorusGeometry(1.25,.08,6,24),rm);r.position.copy(c.p);r.visible=false;w.root.add(r);return r;});w.regions=[["CENTRO",0,.05,0],["NORTE",0,.05,-bounds[1]*.32],["SUL",0,.05,bounds[1]*.32],["OESTE",-bounds[0]*.32,.05,0],["LESTE",bounds[0]*.32,.05,0]];
 for(let x=-bounds[0]*.4;x<=bounds[0]*.4;x+=10)for(let z=-bounds[1]*.4;z<=bounds[1]*.4;z+=10){const p=new T.Vector3(x,.05,z);let blocked=false;for(const b of w.physics.query(p,.5))if(b.containsPoint(new T.Vector3(x,1,z))){blocked=true;break;}if(!blocked)w.node(x,.05,z,"PATROL");}
}
function station(w){
 const B=(k,p,s,r=0)=>box(w,k,new T.Vector3(...p),new T.Vector3(...s),new T.Vector3(r,0,0),true,true);
 B("floor",[0,-.5,0],[52,1,44]);B("hull",[0,4,-21],[52,8,2]);B("hull",[0,4,21],[52,8,2]);B("hull",[25,4,0],[2,8,40]);B("hull",[-25,4,0],[2,8,40]);B("core",[0,4,0],[3,8,3]);
 for(const sz of [-1,1]){B("deck",[0,1.25,16*sz],[30,2.5,8]);for(const sx of [-1,1]){B("deck",[19.5*sx,1.25,17*sz],[9,2.5,6]);B("ramp",[19.5*sx,1.011,10*sz],[4,.5,8.38],-17.35*sz);B("crate",[5*sx,.6,10.6*sz],[2,1.2,2]);B("cover",[4.5*sx,.6,4.5*sz],[2,1.2,.8]);B("cover",[15.5*sx,.6,4*sz],[1,1.2,2.5]);}}
 for(const sx of [-1,1]){B("bridge",[11*sx,2.35,0],[3,.3,24]);B("pillar",[11*sx,1.1,0],[.6,2.2,.6]);B("module",[20*sx,1.5,0],[4,3,6]);}
 for(let x=-22;x<=22;x+=4)for(const sz of [-1,1])box(w,"rib",new T.Vector3(x,4,19.93*sz),new T.Vector3(.6,8,.15),new T.Vector3(),false,true);
 for(let z=-16;z<=16;z+=4)for(const sx of [-1,1])box(w,"rib",new T.Vector3(23.93*sx,4,z),new T.Vector3(.15,8,.6),new T.Vector3(),false,true);
 for(const sz of [-1,1]){box(w,"trimCyan",new T.Vector3(0,6.2,19.84*sz),new T.Vector3(48,.12,.08),new T.Vector3(),false,true);box(w,"trimCyan",new T.Vector3(0,.04,11.97*sz),new T.Vector3(30,.08,.08),new T.Vector3(),false,true);box(w,"trimCyan",new T.Vector3(0,2.46,11.96*sz),new T.Vector3(30,.08,.1),new T.Vector3(),false,true);}
 for(const sx of [-1,1]){box(w,"trimCyan",new T.Vector3(23.84*sx,6.2,0),new T.Vector3(.08,.12,40),new T.Vector3(),false,true);for(const side of [-1,1])box(w,"trimCyan",new T.Vector3(11*sx+1.53*side,2.38,0),new T.Vector3(.06,.08,24),new T.Vector3(),false,true);box(w,"trimOrange",new T.Vector3(20*sx,2.2,0),new T.Vector3(4.06,.12,6.06),new T.Vector3(),false,true);for(const sz of [-1,1]){box(w,"trimCyan",new T.Vector3(19.5*sx,2.46,13.96*sz),new T.Vector3(9,.08,.1),new T.Vector3(),false,true);}}
 for(const d of [new T.Vector3(1,0,0),new T.Vector3(-1,0,0),new T.Vector3(0,0,1),new T.Vector3(0,0,-1)])box(w,"glow",d.clone().multiplyScalar(1.52).add(new T.Vector3(0,4.25,0)),d.x?new T.Vector3(.06,6.5,.4):new T.Vector3(.4,6.5,.06),new T.Vector3(),false,true);
 box(w,"glow",new T.Vector3(0,9.5,0),new T.Vector3(1.6,3,1.6),new T.Vector3(),false,true);
 for(const s of [-1,1]){box(w,"trimCyan",new T.Vector3(0,.02,3.5*s),new T.Vector3(7.15,.04,.15),new T.Vector3(),false,true);box(w,"trimCyan",new T.Vector3(3.5*s,.02,0),new T.Vector3(.15,.04,7.15),new T.Vector3(),false,true);}
 for(let x=-18;x<=18;x+=9)box(w,"beam",new T.Vector3(x,12,0),new T.Vector3(.5,.6,42),new T.Vector3(),false,true);for(const z of [-14,0,14])box(w,"beam",new T.Vector3(0,11.6,z),new T.Vector3(50,.5,.5),new T.Vector3(),false,true);
 const sp=[new T.Vector3(8,2.6,17),new T.Vector3(-8,2.6,-17),new T.Vector3(-8,2.6,17),new T.Vector3(8,2.6,-17),new T.Vector3(14.5,.1,0),new T.Vector3(-14.5,.1,0),new T.Vector3(0,.1,9),new T.Vector3(0,.1,-9)];addSpawns(w,sp);
 addLight(w,new T.Vector3(0,9,0),0x59e6ff,4,14);for(const sx of [-1,1]){addLight(w,new T.Vector3(20*sx,4.5,0),0xff9940,2.5,9);for(const sz of [-1,1]){addLight(w,new T.Vector3(9*sx,1.8,9*sz),0x59e6ff,.9,6);addLight(w,new T.Vector3(19.5*sx,4.5,17*sz),0x59e6ff,2,8);}}
 finish(w,[48,40],[new T.Vector3(11,2.5,0),new T.Vector3(-11,2.5,0)]);
}
function spireProps(){
 const q=[["essentials/Prop_Crate_Large",[16,0,17],0],["essentials/Prop_Crate",[28,0,12],0],["essentials/Prop_Crate_Tarp_Large",[29,0,19],90],["megakit/Prop_Barrel_Large",[33.5,0,12.5],0],["megakit/Prop_Barrel_Large",[34.2,0,13.4],0],["essentials/Prop_SatelliteDish",[31,0,25],0],["essentials/Prop_Desk_Medium",[26,0,5],90],["essentials/Prop_Locker",[30,0,7.25],0],["megakit/Prop_Crate4",[2.6,0,4],0],["megakit/Prop_Crate4",[10.5,0,9.2],0],["megakit/Prop_Barrel_Large",[11.4,0,8.6],0]],out=[];for(const p of q)for(const sx of [-1,1])for(const sz of [-1,1]){const dish=p[0]==="essentials/Prop_SatelliteDish",yaw=dish?(sz<0?180:0):(sx*sz>0?p[2]:-p[2]);out.push([p[0],new T.Vector3(p[1][0]*sx,p[1][1],p[1][2]*sz),yaw]);}return out;
}
const PROP_SIZE={"essentials/Prop_Crate_Large":[3.47,1.5,1.5],"essentials/Prop_Crate":[1.57,1.5,1.5],"essentials/Prop_Crate_Tarp_Large":[3.22,1.57,1.72],"essentials/Prop_SatelliteDish":[1.84,5.79,2.78],"essentials/Prop_Desk_Medium":[2.84,.94,1.03],"essentials/Prop_Locker":[.98,2.67,.5],"megakit/Prop_Crate4":[1.12,1.12,1.12],"megakit/Prop_Barrel_Large":[.51,1.1,.53]};
function propBoxes(w,props){for(const p of props){const s=PROP_SIZE[p[0]].slice();box(w,"prop",p[1].clone().add(new T.Vector3(0,s[1]*.5,0)),new T.Vector3(...s),new T.Vector3(0,p[2],0),true,true);}}
function spire(w){
 box(w,"floor",new T.Vector3(0,-.5,0),new T.Vector3(80,1,64));box(w,"slab",new T.Vector3(0,3.75,0),new T.Vector3(20,.5,16));box(w,"spire",new T.Vector3(0,10,0),new T.Vector3(3,20,3));
 const walls=[];
 for(const sx of [-1,1]){box(w,"wall",new T.Vector3(36.5*sx,10,0),new T.Vector3(1,20,64),new T.Vector3(),true,false);walls.push([new T.Vector3(35.75*sx,2,0),new T.Vector3(.5,4,56)]);box(w,"slab",new T.Vector3(16*sx,3.85,0),new T.Vector3(12,.3,3));walls.push([new T.Vector3(22.25*sx,2,-5),new T.Vector3(.5,4,6)],[new T.Vector3(22.25*sx,2,5),new T.Vector3(.5,4,6)]);box(w,"slab",new T.Vector3(26.5*sx,3.75,0),new T.Vector3(9,.5,16));box(w,"slab",new T.Vector3(33.25*sx,3.75,4.25),new T.Vector3(4.5,.5,7.5));box(w,"ramp",new T.Vector3(33.375*sx,1.776,-3.388),new T.Vector3(3.75,.5,8.944),new T.Vector3(-26.565,0,0));for(const sz of [-1,1]){walls.push([new T.Vector3(23*sx,2,7.75*sz),new T.Vector3(2,4,.5)],[new T.Vector3(31.75*sx,2,7.75*sz),new T.Vector3(7.5,4,.5)]);box(w,"column",new T.Vector3(8*sx,1.75,6*sz),new T.Vector3(.8,3.5,.8));box(w,"ramp",new T.Vector3(6*sx,1.776,11.888*sz),new T.Vector3(4,.5,8.944),new T.Vector3(26.565*sz,0,0));box(w,"ramp",new T.Vector3(22*sx,1.776,15.888*sz),new T.Vector3(4,.5,8.944),new T.Vector3(-26.565*sz,0,0));box(w,"column",new T.Vector3(17*sx,2.5,5*sz),new T.Vector3(1,5,1));box(w,"cover",new T.Vector3(14*sx,.6,12*sz),new T.Vector3(3,1.2,.5));box(w,"cover",new T.Vector3(4*sx,.6,18*sz),new T.Vector3(.5,1.2,3));}}
 for(const sz of [-1,1]){box(w,"wall",new T.Vector3(0,10,28.5*sz),new T.Vector3(80,20,1),new T.Vector3(),true,false);walls.push([new T.Vector3(0,2,27.75*sz),new T.Vector3(72,4,.5)]);box(w,"slab",new T.Vector3(0,3.75,24*sz),new T.Vector3(48,.5,8));for(const [x,len] of [[-17,6],[-6,8],[6,8],[17,6]])walls.push([new T.Vector3(x,1.75,21.25*sz),new T.Vector3(len,3.5,.5)]);box(w,"cover",new T.Vector3(0,4.45,20.05*sz),new T.Vector3(40,.9,.1));}
 for(const sx of [-1,1])box(w,"cover",new T.Vector3(5*sx,.6,0),new T.Vector3(.5,1.2,3));for(const [p,s] of walls)box(w,"wall",p,s);
 const props=spireProps();propBoxes(w,props);
 for(let i=0;i<18;i++)for(let j=0;j<14;j++){const c=new T.Vector3(-34+4*i,.003,-26+4*j);let model="megakit/Platform_Metal";if(Math.abs(c.x)>22&&Math.abs(c.z)<8||Math.abs(c.x)<10&&Math.abs(c.z)<8)model="megakit/Platform_DarkPlates";else if(Math.abs(c.z)>21&&Math.abs(c.x)<20)model="megakit/Platform_Squares";addKit(w,model,yawMatrix(0,c));}
 tile(w,"megakit/Platform_Metal2",-10,10,-8,8,4);for(const s of [-1,1]){tile(w,"megakit/Platform_Metal2",-24,24,s>0?20:-28,s>0?28:-20,4);tile(w,"megakit/Platform_DarkPlates",Math.min(10*s,22*s),Math.max(10*s,22*s),-1.5,1.5,4);tile(w,"megakit/Platform_Metal2",Math.min(22*s,31*s),Math.max(22*s,31*s),-8,8,4);tile(w,"megakit/Platform_Metal2",Math.min(31*s,35.5*s),Math.max(31*s,35.5*s),.5,8,4);}
 for(const sx of [-1,1]){rampPieces(w,new T.Vector3(33.375*sx,4,.5),new T.Vector3(0,0,-1),3.75);for(const sz of [-1,1]){rampPieces(w,new T.Vector3(6*sx,4,8*sz),new T.Vector3(0,0,sz),4);rampPieces(w,new T.Vector3(22*sx,4,20*sz),new T.Vector3(0,0,-sz),4);}}
 for(const [p,s] of walls)clad(w,p,s);for(const sx of [-1,1]){doorPiece(w,new T.Vector3(22.25*sx,0,0),new T.Vector3(1,0,0),4);for(const sz of [-1,1])doorPiece(w,new T.Vector3(26*sx,0,7.75*sz),new T.Vector3(0,0,1),4);}for(const sz of [-1,1])for(const x of [-12,0,12])doorPiece(w,new T.Vector3(x,0,21.25*sz),new T.Vector3(0,0,1),3.5);
 for(const sx of [-1,1])for(const sz of [-1,1]){addKit(w,"megakit/Column_Round",scaledMatrix(new T.Vector3(.8,.75,.8),new T.Vector3(8*sx,0,6*sz)));addKit(w,"megakit/Column_Round",yawMatrix(0,new T.Vector3(17*sx,0,5*sz)));}addKit(w,"megakit/Column_Round",scaledMatrix(new T.Vector3(3,4,3),new T.Vector3()));
 for(const s of [-1,1]){box(w,"trimCyan",new T.Vector3(0,3.97,8.02*s),new T.Vector3(20,.06,.06),new T.Vector3(),false,true);box(w,"trimCyan",new T.Vector3(10.02*s,3.97,0),new T.Vector3(.06,.06,16),new T.Vector3(),false,true);box(w,"trimCyan",new T.Vector3(0,3.97,19.98*s),new T.Vector3(48,.06,.06),new T.Vector3(),false,true);box(w,"trimOrange",new T.Vector3(22*s,4.25,0),new T.Vector3(.12,.08,4),new T.Vector3(),false,true);}
 for(const d of [new T.Vector3(1,0,0),new T.Vector3(-1,0,0),new T.Vector3(0,0,1),new T.Vector3(0,0,-1)])box(w,"glow",d.clone().multiplyScalar(1.52).add(new T.Vector3(0,12,0)),d.x?new T.Vector3(.06,14,.3):new T.Vector3(.3,14,.06),new T.Vector3(),false,true);box(w,"glow",new T.Vector3(0,20.6,0),new T.Vector3(1.2,1.2,1.2),new T.Vector3(),false,true);
 const sp=[];for(const sx of [-1,1])for(const sz of [-1,1]){sp.push(new T.Vector3(27.5*sx,.05,2.5*sz),new T.Vector3(25*sx,4.05,5*sz),new T.Vector3(31*sx,.05,16*sz),new T.Vector3(8*sx,.05,24.5*sz));}addSpawns(w,sp);
 for(const sx of [-1,1])for(const sz of [-1,1])padTo(w,new T.Vector3(15*sx,0,14.5*sz),new T.Vector3(6.5*sx,4,4.5*sz),"PLAZA CORNER");
 addLight(w,new T.Vector3(0,14,0),0x59e6ff,5,18);
 for(const sx of [-1,1]){addLight(w,new T.Vector3(26*sx,3.2,0),0xff9940,5,11);addLight(w,new T.Vector3(32*sx,3.2,4),0x59e6ff,4,9);for(const sz of [-1,1]){addLight(w,new T.Vector3(5*sx,3,4*sz),0x59e6ff,4,9);addLight(w,new T.Vector3(30*sx,4,20*sz),0x59e6ff,1.5,9);addLight(w,new T.Vector3(14*sx,2.5,12*sz),0x59e6ff,.8,6);}}
 for(const sz of [-1,1])for(const x of [-16,-8,0,8,16])addLight(w,new T.Vector3(x,3.1,24.5*sz),0x59e6ff,5,9);
 finish(w,[72,56],[new T.Vector3(0,4.05,0),new T.Vector3(25,4.05,5)]);
}
function foundryProps(){const q=[["essentials/Prop_Crate_Large",[14,0,15],0],["essentials/Prop_Crate",[17.5,0,3],0],["essentials/Prop_Crate_Tarp_Large",[20,0,16.5],90],["megakit/Prop_Barrel_Large",[26.5,0,17.5],0],["megakit/Prop_Barrel_Large",[25.8,0,18.4],0],["megakit/Prop_Barrel_Large",[10.5,0,12.5],0],["essentials/Prop_Locker",[26.5,0,4.8],0],["megakit/Prop_Crate4",[3.2,0,2.8],0],["megakit/Prop_Crate4",[12.5,0,4.5],0]],out=[];for(const p of q)for(const sx of [-1,1])for(const sz of [-1,1])out.push([p[0],new T.Vector3(p[1][0]*sx,p[1][1],p[1][2]*sz),sx*sz>0?p[2]:-p[2]]);return out;}
function foundry(w){
 box(w,"floor",new T.Vector3(0,-.5,0),new T.Vector3(64,1,48));box(w,"spire",new T.Vector3(0,3,0),new T.Vector3(3,6,3));const walls=[];
 for(const sx of [-1,1]){box(w,"wall",new T.Vector3(28.5*sx,10,0),new T.Vector3(1,20,48),new T.Vector3(),true,false);walls.push([new T.Vector3(27.75*sx,2,0),new T.Vector3(.5,4,40)]);box(w,"slab",new T.Vector3(23.75*sx,3.75,0),new T.Vector3(7.5,.5,12.5));box(w,"cover",new T.Vector3(9*sx,.6,0),new T.Vector3(.5,1.2,4));for(const sz of [-1,1]){walls.push([new T.Vector3(20.25*sx,2,4*sz),new T.Vector3(.5,4,4)],[new T.Vector3(20.75*sx,2,6*sz),new T.Vector3(1.5,4,.5)],[new T.Vector3(26.5*sx,2,6*sz),new T.Vector3(2,4,.5)]);box(w,"ramp",new T.Vector3(25.75*sx,1.776,(10.25-.1118)*sz),new T.Vector3(3.5,.5,8.944),new T.Vector3(26.565*sz,0,0));box(w,"ramp",new T.Vector3((16-.1118)*sx,1.776,9*sz),new T.Vector3(8.944,.5,4),new T.Vector3(0,0,-26.565*sx));box(w,"column",new T.Vector3(6*sx,1.75,9*sz),new T.Vector3(.8,3.5,.8));box(w,"cover",new T.Vector3(6*sx,.6,15.5*sz),new T.Vector3(3,1.2,.5));}}
 for(const sz of [-1,1]){box(w,"wall",new T.Vector3(0,10,20.5*sz),new T.Vector3(64,20,1),new T.Vector3(),true,false);walls.push([new T.Vector3(0,2,19.75*sz),new T.Vector3(56,4,.5)]);box(w,"slab",new T.Vector3(0,3.75,9*sz),new T.Vector3(24,.5,4));box(w,"cover",new T.Vector3(0,4.45,7.05*sz),new T.Vector3(16,.9,.1));box(w,"cover",new T.Vector3(0,.6,4.5*sz),new T.Vector3(3,1.2,.5));}
 for(const [p,s] of walls)box(w,"wall",p,s);const props=foundryProps();propBoxes(w,props);
 for(let i=0;i<14;i++)for(let j=0;j<10;j++){const c=new T.Vector3(-26+4*i,.003,-18+4*j);let model="megakit/Platform_Metal";if(Math.abs(c.x)>20&&Math.abs(c.z)<6||Math.abs(c.x)<6&&Math.abs(c.z)<6)model="megakit/Platform_DarkPlates";else if(Math.abs(c.z)>12)model="megakit/Platform_Squares";addKit(w,model,yawMatrix(0,c));}
 for(const s of [-1,1]){tile(w,"megakit/Platform_Metal2",-12,12,s>0?7:-11,s>0?11:-7,4);tile(w,"megakit/Platform_DarkPlates",Math.min(20*s,27.5*s),Math.max(20*s,27.5*s),-6.25,6.25,4);}
 for(const sx of [-1,1])for(const sz of [-1,1]){rampPieces(w,new T.Vector3(25.75*sx,4,6.25*sz),new T.Vector3(0,0,sz),3.5);rampPieces(w,new T.Vector3(12*sx,4,9*sz),new T.Vector3(sx,0,0),4);}
 for(const [p,s] of walls)clad(w,p,s,27.5,19.5);for(const sx of [-1,1]){doorPiece(w,new T.Vector3(20.25*sx,0,0),new T.Vector3(1,0,0),4);for(const sz of [-1,1]){doorPiece(w,new T.Vector3(23.5*sx,0,6*sz),new T.Vector3(0,0,1),4);addKit(w,"megakit/Column_Round",scaledMatrix(new T.Vector3(.8,.7,.8),new T.Vector3(6*sx,0,9*sz)));}}addKit(w,"megakit/Column_Round",scaledMatrix(new T.Vector3(3.4,1.2,3.4),new T.Vector3()));
 for(const s of [-1,1]){for(const t of [-1,1]){box(w,"trimOrange",new T.Vector3(0,3.97,(9+2.02*t)*s),new T.Vector3(24,.06,.06),new T.Vector3(),false,true);box(w,"trimCyan",new T.Vector3(23.75*s,3.97,6.27*t),new T.Vector3(7.5,.06,.06),new T.Vector3(),false,true);}box(w,"trimCyan",new T.Vector3(19.98*s,3.97,0),new T.Vector3(.06,.06,12.5),new T.Vector3(),false,true);box(w,"trimOrange",new T.Vector3(0,4.92,7.05*s),new T.Vector3(16,.04,.12),new T.Vector3(),false,true);}
 for(const d of [new T.Vector3(1,0,0),new T.Vector3(-1,0,0),new T.Vector3(0,0,1),new T.Vector3(0,0,-1)])box(w,"glow",d.clone().multiplyScalar(1.72).add(new T.Vector3(0,5.2,0)),d.x?new T.Vector3(.06,1.2,1.6):new T.Vector3(1.6,1.2,.06),new T.Vector3(),false,true);box(w,"glow",new T.Vector3(0,6.05,0),new T.Vector3(2.6,.1,2.6),new T.Vector3(),false,true);
 const sp=[];for(const sx of [-1,1])for(const sz of [-1,1])sp.push(new T.Vector3(23.5*sx,.05,3*sz),new T.Vector3(24*sx,4.05,3*sz),new T.Vector3(17*sx,.05,12.5*sz),new T.Vector3(4*sx,4.05,9*sz));addSpawns(w,sp);
 for(const sx of [-1,1])for(const sz of [-1,1])padTo(w,new T.Vector3(9*sx,0,16.5*sz),new T.Vector3(6*sx,4,9.3*sz),"CATWALK");
 addLight(w,new T.Vector3(0,7.5,0),0xff8c33,6,16);
 for(const sx of [-1,1])for(const sz of [-1,1]){addLight(w,new T.Vector3(23.75*sx,3.1,3*sz),0x59e6ff,4.5,9);addLight(w,new T.Vector3(6*sx,3,9*sz),0xff8c33,3,8);addLight(w,new T.Vector3(16*sx,3,16*sz),0xff8c33,1.5,9);addLight(w,new T.Vector3(9*sx,2,2*sz),0xff8c33,.8,6);}
 finish(w,[56,40],[new T.Vector3(0,4.05,9),new T.Vector3(24,4.05,3)]);
}
const BUILDERS={meridian:station,spire,foundry};
export const IONFALL_MAP_IDS=Object.freeze(Object.keys(BUILDERS));
export function buildIonfallMap(w,id){w.mapAnimated=[];BUILDERS[id](w);attachExactMap(w,id);}
export function animateIonfallMap(w,time,_dt){for(const a of w.mapAnimated||[])if(a.type==="pad"){for(let i=0;i<a.rings.length;i++){const t=(time/1.2+i/3)%1,r=a.rings[i];r.position.y=.08+t*1.6;r.scale.setScalar(1-.45*t);r.material.opacity=(1-t)*.7;}a.disc.material.emissiveIntensity=.5+.25*Math.sin(time*4+a.phase);}}
