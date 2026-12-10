import * as T from "../../vendor/three.module.js";
import { GLTFLoader } from "../../vendor/GLTFLoader.js";
import { mergeGeometries } from "../../vendor/BufferGeometryUtils.js";
import { applyExactMapTheme } from "./MapThemes.js";
import { attachMapScenery } from "./MapScenery.js";

const ASSET_BASE=new URL("../../assets/exact/maps/",import.meta.url).href;
const DIRECT=Object.freeze({
  breakwater:ASSET_BASE+"compound.glb",
  facility:ASSET_BASE+"facility.glb",
  highlands:ASSET_BASE+"highlands.glb",
  warehouse:ASSET_BASE+"warehouse.glb",
  ruins:ASSET_BASE+"ruins.glb",
  wasteland:ASSET_BASE+"wasteland.glb",
  outpost:ASSET_BASE+"outpost.glb",
  badlands:ASSET_BASE+"badlands.glb",
  meridian:ASSET_BASE+"station.glb",
  spire:ASSET_BASE+"spire.glb",
  foundry:ASSET_BASE+"foundry.glb",
});
const OPENFIRE=new Set(["breakwater","facility","highlands","warehouse","ruins","wasteland","outpost","badlands"]);
const EXTERNAL=new Set();
const IONFALL=new Set(["meridian","spire","foundry"]);
const IONFALL_LIGHT_BUDGET=Object.freeze({meridian:3,spire:2,foundry:2});
const IONFALL_RAMP_SPECS=Object.freeze({
  meridian:Array.from({length:4},(_,i)=>{
    const sx=i<2?-1:1,sz=i%2===0?-1:1;
    return {pos:[19.5*sx,1.011,10*sz],size:[4,.5,8.38],rot:[-17.35*sz,0,0]};
  }),
  spire:[
    ...[-1,1].map(sx=>({pos:[33.375*sx,1.776,-3.388],size:[3.75,.5,8.944],rot:[-26.565,0,0]})),
    ...[-1,1].flatMap(sx=>[-1,1].map(sz=>({pos:[6*sx,1.776,11.888*sz],size:[4,.5,8.944],rot:[26.565*sz,0,0]}))),
    ...[-1,1].flatMap(sx=>[-1,1].map(sz=>({pos:[22*sx,1.776,15.888*sz],size:[4,.5,8.944],rot:[-26.565*sz,0,0]}))),
  ],
  foundry:[
    ...[-1,1].flatMap(sx=>[-1,1].map(sz=>({pos:[25.75*sx,1.776,(10.25-.1118)*sz],size:[3.5,.5,8.944],rot:[26.565*sz,0,0]}))),
    ...[-1,1].flatMap(sx=>[-1,1].map(sz=>({pos:[(16-.1118)*sx,1.776,9*sz],size:[8.944,.5,4],rot:[0,0,-26.565*sx]}))),
  ],
});

const OPENFIRE_SLOPES=Object.freeze({
  breakwater:[{bottom:[8.5,0,6],top:[6.5,5.2,6],width:3}],
  highlands:[
    {bottom:[0,0,16],top:[0,2,9],width:5},
    {bottom:[9,2,0],top:[5,4,0],width:4},
    {bottom:[0,4,-6],top:[0,6,-2.5],width:3.5},
    {bottom:[-20,0,-10],top:[-20,3,-15.5],width:4},
    {bottom:[20,0,10],top:[20,3,15.5],width:4},
  ],
  ruins:[
    {bottom:[0,0,15],top:[0,2.5,7],width:5},
    {bottom:[0,0,-15],top:[0,2.5,-7],width:5},
  ],
  outpost:[
    {bottom:[42,0,27],top:[42,3,32],width:5},
    {bottom:[-46,0,-34],top:[-46,2.5,-38],width:5},
  ],
});
const OPENFIRE_LIGHT_TINT=Object.freeze({
  breakwater:0x74818d,facility:0x71808a,highlands:0x7a827f,warehouse:0x6f7a82,
  ruins:0x7d7c79,wasteland:0x7d7469,outpost:0x787872,badlands:0x7b756c,
});

const loader=new GLTFLoader(),cache=new Map(),MAX_SCENE_CACHE=3;
let sketchfabColorsCache=null,sketchfabColorsPromise=null;
function loadSketchfabColors(){
  if(sketchfabColorsCache)return Promise.resolve(sketchfabColorsCache);
  if(!sketchfabColorsPromise)sketchfabColorsPromise=fetch(ASSET_BASE+"sketchfab-colors.json").then(r=>{if(!r.ok)throw new Error("Falha ao carregar materiais Sketchfab: "+r.status);return r.json();}).then(v=>{
    for(const map of Object.values(v))for(const [name,rgb] of Object.entries({...map})){const clean=name.replaceAll(".","");if(!(clean in map))map[clean]=rgb;}
    return sketchfabColorsCache=v;
  });
  return sketchfabColorsPromise;
}

function sceneActive(scene){return !!scene?.parent?.parent;}
function disposeSource(scene){
  scene?.removeFromParent?.();
  const geos=new Set(),mats=new Set(),tex=new Set();
  scene?.traverse?.(o=>{
    if(o.geometry)geos.add(o.geometry);
    for(const m of [o.material].flat().filter(Boolean)){
      mats.add(m);
      for(const k of ["map","normalMap","roughnessMap","metalnessMap","emissiveMap","aoMap","alphaMap"])if(m[k])tex.add(m[k]);
    }
  });
  geos.forEach(g=>g.dispose?.());mats.forEach(m=>m.dispose?.());tex.forEach(t=>t.dispose?.());
}
function trimCache(currentId){
  if(cache.size<=MAX_SCENE_CACHE)return;
  for(const [id,entry] of [...cache]){
    if(cache.size<=MAX_SCENE_CACHE)break;
    if(id===currentId||!entry.scene||sceneActive(entry.scene))continue;
    cache.delete(id);disposeSource(entry.scene);
  }
}

function sourceFor(id){
  if(cache.has(id)){
    const entry=cache.get(id);cache.delete(id);cache.set(id,entry);return entry.promise;
  }
  const entry={scene:null,promise:null};
  entry.promise=(async()=>{
    if(!DIRECT[id])throw new Error("Exact map asset missing: "+id);
    const scene=(await loader.loadAsync(DIRECT[id])).scene;
    if(EXTERNAL.has(id)){
      await loadSketchfabColors();
      scene.rotation.x=-Math.PI/2;
      scene.updateMatrixWorld(true);
      const b=new T.Box3().setFromObject(scene),c=b.getCenter(new T.Vector3());
      scene.position.x-=c.x;scene.position.z-=c.z;
    }
    scene.updateMatrixWorld(true);entry.scene=scene;trimCache(id);return scene;
  })().catch(err=>{cache.delete(id);throw err;});
  cache.set(id,entry);return entry.promise;
}
function proxyMaterial(){return new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false,side:T.DoubleSide});}
function physicsBox(w,size,pos){
  const mesh=new T.Mesh(new T.BoxGeometry(Math.max(.02,size.x),Math.max(.02,size.y),Math.max(.02,size.z)),proxyMaterial());
  mesh.position.copy(pos);mesh.visible=false;mesh.userData.physicsProxy=true;w.root.add(mesh);w.physics.add(mesh);return mesh;
}
function stairCollision(w,mesh){
  const geo=mesh.geometry;geo.computeBoundingBox();const bb=geo.boundingBox;if(!bb)return false;
  const size=bb.getSize(new T.Vector3()),center=bb.getCenter(new T.Vector3()),q=mesh.getWorldQuaternion(new T.Quaternion());
  const ax=new T.Vector3(1,0,0).applyQuaternion(q),ay=new T.Vector3(0,1,0).applyQuaternion(q),az=new T.Vector3(0,0,1).applyQuaternion(q);
  const xTilt=Math.abs(ax.y),zTilt=Math.abs(az.y);if(Math.max(xTilt,zTilt)<.035)return false;
  const localRun=zTilt>=xTilt?new T.Vector3(0,0,1):new T.Vector3(1,0,0),run=zTilt>=xTilt?size.z:size.x,width=zTilt>=xTilt?size.x:size.z,thick=size.y;
  const a=center.clone().addScaledVector(localRun,-run*.5).applyMatrix4(mesh.matrixWorld),b=center.clone().addScaledVector(localRun,run*.5).applyMatrix4(mesh.matrixWorld),up=ay.normalize().multiplyScalar(thick*.5);
  let low=a.clone().add(up),high=b.clone().add(up);if(low.y>high.y)[low,high]=[high,low];
  const rise=high.y-low.y;if(rise<.08)return false;
  const dx=high.x-low.x,dz=high.z-low.z,horiz=Math.hypot(dx,dz);if(horiz<.08)return false;
  const steps=Math.max(2,Math.ceil(rise/.28)),seg=horiz/steps,base=low.y-.035;
  for(let i=0;i<steps;i++){
    const f=(i+.5)/steps,top=low.y+rise*(i+1)/steps,cx=low.x+dx*f,cz=low.z+dz*f,h=Math.max(.04,top-base);
    const sx=Math.abs(dx)>=Math.abs(dz)?seg+.08:width,sz=Math.abs(dx)>=Math.abs(dz)?width:seg+.08;
    physicsBox(w,new T.Vector3(sx,h,sz),new T.Vector3(cx,base+h*.5,cz));w.node(cx,top+.03,cz,"HIGH_GROUND");
  }
  return true;
}

function rampStripCandidate(spec,p,normal,pad=.38){
  const c=new T.Vector3(...spec.pos),q=new T.Quaternion().setFromEuler(new T.Euler(
    T.MathUtils.degToRad(spec.rot[0]||0),T.MathUtils.degToRad(spec.rot[1]||0),T.MathUtils.degToRad(spec.rot[2]||0)));
  const local=p.clone().sub(c).applyQuaternion(q.invert()),sz=spec.size;
  if(Math.abs(local.x)>sz[0]*.5+pad||Math.abs(local.z)>sz[2]*.5+pad||Math.abs(local.y)>.8)return false;
  return Math.abs(normal.y)<.94;
}
function stripBrokenRampTriangles(root,specs){
  root.updateMatrixWorld(true);
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),centroid=new T.Vector3(),
        ab=new T.Vector3(),ac=new T.Vector3(),normal=new T.Vector3();
  root.traverse(o=>{
    if(!o.isMesh||!o.geometry||!o.name.startsWith("Kit"))return;
    const g=o.geometry,pos=g.getAttribute("position"),index=g.index;if(!pos||!index)return;
    const src=index.array,keep=[];
    for(let i=0;i+2<src.length;i+=3){
      a.fromBufferAttribute(pos,src[i]).applyMatrix4(o.matrixWorld);
      b.fromBufferAttribute(pos,src[i+1]).applyMatrix4(o.matrixWorld);
      c.fromBufferAttribute(pos,src[i+2]).applyMatrix4(o.matrixWorld);
      centroid.copy(a).add(b).add(c).multiplyScalar(1/3);
      ab.copy(b).sub(a);ac.copy(c).sub(a);normal.crossVectors(ab,ac);
      if(normal.lengthSq()>1e-10)normal.normalize();else normal.set(0,1,0);
      if(!specs.some(spec=>rampStripCandidate(spec,centroid,normal)))keep.push(src[i],src[i+1],src[i+2]);
    }
    if(keep.length===src.length)return;
    const clone=g.clone();clone.setIndex(keep);clone.computeBoundingBox();clone.computeBoundingSphere();o.geometry=clone;
  });
}
function solidSupportGeometry(low,high,width,baseY){
  const slopeDir=high.clone().sub(low);if(slopeDir.lengthSq()<1e-8)slopeDir.set(0,0,1);slopeDir.normalize();
  const horiz=new T.Vector3(slopeDir.x,0,slopeDir.z);if(horiz.lengthSq()<1e-8)horiz.set(0,0,1);horiz.normalize();
  const side=new T.Vector3(-horiz.z,0,horiz.x).multiplyScalar(width*.5+.16);
  const overlap=.22,inset=.055;
  const lo=low.clone().addScaledVector(slopeDir,-overlap);lo.y-=inset;
  const hi=high.clone().addScaledVector(slopeDir,overlap);hi.y-=inset;
  baseY=Math.min(baseY,lo.y-.08,-.08);
  const ll=lo.clone().add(side),lr=lo.clone().sub(side),hl=hi.clone().add(side),hr=hi.clone().sub(side);
  const bll=new T.Vector3(ll.x,baseY,ll.z),blr=new T.Vector3(lr.x,baseY,lr.z),
        bhl=new T.Vector3(hl.x,baseY,hl.z),bhr=new T.Vector3(hr.x,baseY,hr.z);
  const v=[
    ...ll.toArray(),...hl.toArray(),...lr.toArray(), ...lr.toArray(),...hl.toArray(),...hr.toArray(),
    ...bll.toArray(),...bhl.toArray(),...ll.toArray(), ...ll.toArray(),...bhl.toArray(),...hl.toArray(),
    ...lr.toArray(),...hr.toArray(),...blr.toArray(), ...blr.toArray(),...hr.toArray(),...bhr.toArray(),
    ...bhl.toArray(),...bhr.toArray(),...hl.toArray(), ...hl.toArray(),...bhr.toArray(),...hr.toArray(),
    ...bll.toArray(),...ll.toArray(),...blr.toArray(), ...blr.toArray(),...ll.toArray(),...lr.toArray(),
    ...bll.toArray(),...blr.toArray(),...bhl.toArray(), ...bhl.toArray(),...blr.toArray(),...bhr.toArray(),
  ];
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(v,3));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
}function supportMaterial(material,fallback=0x343b46){
  const c=material?.color?.clone?.()||new T.Color(fallback);
  if(c.r+c.g+c.b>2.55)c.setHex(fallback);else c.multiplyScalar(.72);
  return new T.MeshStandardMaterial({color:c,roughness:.94,metalness:.015,side:T.DoubleSide});
}function makeFlushSupport(low,high,width,material,fallback=0x343b46){
  const horiz=high.clone().sub(low).setY(0);if(horiz.lengthSq()<1e-8)horiz.set(0,0,1);horiz.normalize();
  const side=new T.Vector3(-horiz.z,0,horiz.x).multiplyScalar(width*.5+.015);
  const lo=low.clone(),hi=high.clone();lo.y-=.055;hi.y-=.055;
  const baseY=Math.min(-.035,lo.y-.035);
  const ll=lo.clone().add(side),lr=lo.clone().sub(side),hl=hi.clone().add(side),hr=hi.clone().sub(side);
  const bll=new T.Vector3(ll.x,baseY,ll.z),blr=new T.Vector3(lr.x,baseY,lr.z),bhl=new T.Vector3(hl.x,baseY,hl.z),bhr=new T.Vector3(hr.x,baseY,hr.z);
  const v=[
    ...ll.toArray(),...hl.toArray(),...lr.toArray(), ...lr.toArray(),...hl.toArray(),...hr.toArray(),
    ...bll.toArray(),...bhl.toArray(),...ll.toArray(), ...ll.toArray(),...bhl.toArray(),...hl.toArray(),
    ...lr.toArray(),...hr.toArray(),...blr.toArray(), ...blr.toArray(),...hr.toArray(),...bhr.toArray(),
    ...bhl.toArray(),...bhr.toArray(),...hl.toArray(), ...hl.toArray(),...bhr.toArray(),...hr.toArray(),
    ...bll.toArray(),...ll.toArray(),...blr.toArray(), ...blr.toArray(),...ll.toArray(),...lr.toArray(),
    ...bll.toArray(),...blr.toArray(),...bhl.toArray(), ...bhl.toArray(),...blr.toArray(),...bhr.toArray(),
  ];
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(v,3));g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  const c=material?.color?.clone?.()||new T.Color(fallback);if(c.r+c.g+c.b>2.55)c.setHex(fallback);else c.multiplyScalar(.82);
  const m=new T.Mesh(g,new T.MeshStandardMaterial({color:c,roughness:.92,metalness:.015,side:T.DoubleSide}));
  m.name="ZD_RampSupport";m.userData.exactMapAsset=true;m.userData.rampSupport=true;m.receiveShadow=true;m.castShadow=false;return m;
}
function ionfallSurface(spec){
  const size=new T.Vector3(...spec.size),pos=new T.Vector3(...spec.pos),q=new T.Quaternion().setFromEuler(new T.Euler(
    T.MathUtils.degToRad(spec.rot[0]||0),T.MathUtils.degToRad(spec.rot[1]||0),T.MathUtils.degToRad(spec.rot[2]||0)
  ));
  const ax=new T.Vector3(1,0,0).applyQuaternion(q),ay=new T.Vector3(0,1,0).applyQuaternion(q),az=new T.Vector3(0,0,1).applyQuaternion(q);
  const useZ=Math.abs(az.y)>=Math.abs(ax.y),runAxis=useZ?az:ax,run=useZ?size.z:size.x,width=useZ?size.x:size.z,topOffset=ay.clone().multiplyScalar(size.y*.5);
  let low=pos.clone().addScaledVector(runAxis,-run*.5).add(topOffset),high=pos.clone().addScaledVector(runAxis,run*.5).add(topOffset);
  if(low.y>high.y)[low,high]=[high,low];return {low,high,width};
}
function makeIonfallRampWedge(spec,material){
  const f=ionfallSurface(spec),horiz=f.high.clone().sub(f.low).setY(0);
  if(horiz.lengthSq()<1e-8)horiz.set(0,0,1);horiz.normalize();
  const side=new T.Vector3(-horiz.z,0,horiz.x).multiplyScalar(f.width*.5+.01);
  const low=f.low.clone(),high=f.high.clone(),baseY=Math.min(-.025,low.y-.025);
  const ll=low.clone().add(side),lr=low.clone().sub(side),hl=high.clone().add(side),hr=high.clone().sub(side);
  const bll=new T.Vector3(ll.x,baseY,ll.z),blr=new T.Vector3(lr.x,baseY,lr.z),
        bhl=new T.Vector3(hl.x,baseY,hl.z),bhr=new T.Vector3(hr.x,baseY,hr.z);
  const v=[
    ...ll.toArray(),...hl.toArray(),...lr.toArray(), ...lr.toArray(),...hl.toArray(),...hr.toArray(),
    ...bll.toArray(),...bhl.toArray(),...ll.toArray(), ...ll.toArray(),...bhl.toArray(),...hl.toArray(),
    ...lr.toArray(),...hr.toArray(),...blr.toArray(), ...blr.toArray(),...hr.toArray(),...bhr.toArray(),
    ...bhl.toArray(),...bhr.toArray(),...hl.toArray(), ...hl.toArray(),...bhr.toArray(),...hr.toArray(),
    ...bll.toArray(),...ll.toArray(),...blr.toArray(), ...blr.toArray(),...ll.toArray(),...lr.toArray(),
    ...bll.toArray(),...blr.toArray(),...bhl.toArray(), ...bhl.toArray(),...blr.toArray(),...bhr.toArray(),
  ];
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(v,3));
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();
  const mat=material?.clone?.()||new T.MeshStandardMaterial({color:0x68737e,roughness:.78,metalness:.04});
  const m=new T.Mesh(g,mat);m.name="ZD_RampRepair";m.userData.exactMapAsset=true;m.userData.rampRepair=true;
  m.receiveShadow=true;m.castShadow=false;return m;
}
function makeOpenFireSupport(spec,material){
  const low=new T.Vector3(...spec.bottom),high=new T.Vector3(...spec.top),baseY=Math.min(low.y,high.y)-.06;
  const m=new T.Mesh(solidSupportGeometry(low,high,spec.width,baseY),supportMaterial(material,0x4b356f));
  m.name="ZD_RampSupport";m.userData.exactMapAsset=true;m.userData.rampSupport=true;m.receiveShadow=true;m.castShadow=true;return m;
}
function makeRampUnderfill(spec,material){
  const size=new T.Vector3(...spec.size),pos=new T.Vector3(...spec.pos);
  const q=new T.Quaternion().setFromEuler(new T.Euler(
    T.MathUtils.degToRad(spec.rot[0]||0),T.MathUtils.degToRad(spec.rot[1]||0),T.MathUtils.degToRad(spec.rot[2]||0)
  ));
  const ax=new T.Vector3(1,0,0).applyQuaternion(q),ay=new T.Vector3(0,1,0).applyQuaternion(q),az=new T.Vector3(0,0,1).applyQuaternion(q);
  const useZ=Math.abs(az.y)>=Math.abs(ax.y),runAxis=useZ?az:ax,run=useZ?size.z:size.x,width=useZ?size.x:size.z;
  const topOffset=ay.clone().multiplyScalar(size.y*.5);
  let low=pos.clone().addScaledVector(runAxis,-run*.5).add(topOffset);
  let high=pos.clone().addScaledVector(runAxis,run*.5).add(topOffset);
  if(low.y>high.y)[low,high]=[high,low];
  const baseY=low.y-.08;
  const m=new T.Mesh(solidSupportGeometry(low,high,width,baseY),supportMaterial(material));
  m.name="ZD_RampSupport";m.userData.exactMapAsset=true;m.userData.rampSupport=true;m.receiveShadow=true;m.castShadow=false;return m;
}
function repairIonfallRamps(id,root){
  const specs=IONFALL_RAMP_SPECS[id];if(!specs||root.userData.rampsRepaired)return;
  root.userData.rampsRepaired=true;
  if(id==="meridian"){const broken=root.getObjectByName("Ramp");if(broken)broken.visible=false;}
  else stripBrokenRampTriangles(root,specs);
  let source=root.getObjectByName(id==="meridian"?"Ramp":"Slab");
  let material=Array.isArray(source?.material)?source.material[0]:source?.material;
  material=material?.clone?.()||new T.MeshStandardMaterial({color:0x858c99,roughness:.7,metalness:.05});
  for(const spec of specs){
    if(id==="spire"||id==="foundry"){root.add(makeIonfallRampWedge(spec,material));continue;}
    const m=new T.Mesh(new T.BoxGeometry(...spec.size),material);
    m.name="ZD_RampRepair";m.position.set(...spec.pos);
    m.rotation.set(T.MathUtils.degToRad(spec.rot[0]||0),T.MathUtils.degToRad(spec.rot[1]||0),T.MathUtils.degToRad(spec.rot[2]||0));
    m.receiveShadow=true;m.castShadow=false;m.userData.exactMapAsset=true;m.userData.rampRepair=true;root.add(m);
    root.add(makeRampUnderfill(spec,material));
  }
}
function polishOpenFireMaterials(id,root){
  const tint=OPENFIRE_LIGHT_TINT[id];if(!tint)return;
  const cache=new Map();
  root.traverse(o=>{
    if(!o.isMesh||!o.material)return;
    const mats=[o.material].flat();
    let changed=false;
    const next=mats.map(m=>{
      const texName=(m?.map?.name||"").toLowerCase();
      if(texName!=="texture_132")return m;
      changed=true;
      if(cache.has(m.uuid))return cache.get(m.uuid);
      const c=m.clone();c.color.setHex(tint);c.roughness=Math.max(.78,c.roughness??.8);c.metalness=Math.min(.04,c.metalness??0);
      cache.set(m.uuid,c);return c;
    });
    if(changed)o.material=Array.isArray(o.material)?next:next[0];
  });
}
function slopeFrame(spec,thickness=.5){
  const a=new T.Vector3(...spec.bottom),b=new T.Vector3(...spec.top),delta=b.clone().sub(a);
  const run=delta.length();if(run<.1)return null;
  const fwd=delta.clone().normalize();
  let right=new T.Vector3(0,1,0).cross(fwd);if(right.lengthSq()<1e-8)right.set(1,0,0);right.normalize();
  const up=fwd.clone().cross(right).normalize();
  const mid=a.clone().add(b).multiplyScalar(.5).addScaledVector(up,-thickness*.5);
  return {a,b,run,fwd,right,up,mid,thickness,width:spec.width};
}
function makeSlopeMesh(spec,material){
  const f=slopeFrame(spec,.5);if(!f)return null;
  const basis=new T.Matrix4().makeBasis(f.right,f.up,f.fwd);
  const m=new T.Mesh(new T.BoxGeometry(spec.width,.5,f.run),material);
  m.name="ZD_OpenFireRampRepair";m.position.copy(f.mid);m.quaternion.setFromRotationMatrix(basis);
  m.receiveShadow=true;m.castShadow=true;m.userData.exactMapAsset=true;m.userData.rampRepair=true;
  m.userData.rampCollision={bottom:[...spec.bottom],top:[...spec.top],width:spec.width};
  return m;
}
function repairOpenFireSlopes(id,root){
  const specs=OPENFIRE_SLOPES[id];if(!specs||root.userData.openfireSlopesRepaired)return;
  root.userData.openfireSlopesRepaired=true;root.updateMatrixWorld(true);
  const candidates=[];
  root.traverse(o=>{
    if(!o.isMesh||!o.geometry)return;
    const q=o.getWorldQuaternion(new T.Quaternion()),ax=new T.Vector3(1,0,0).applyQuaternion(q),az=new T.Vector3(0,0,1).applyQuaternion(q);
    if(Math.max(Math.abs(ax.y),Math.abs(az.y))>=.035)candidates.push(o);
  });
  const unused=new Set(candidates);let fallbackMat=null;
  if(id==="highlands"||id==="outpost"){
    for(const o of candidates){fallbackMat ||= Array.isArray(o.material)?o.material[0]:o.material;o.visible=false;o.userData.visualRepairHidden=true;}
    const mat=fallbackMat?.clone?.()||new T.MeshStandardMaterial({color:0x6546a8,roughness:.82,metalness:.02});
    for(const spec of specs){
      const m=makeSlopeMesh(spec,mat);if(!m)continue;
      m.userData.includeRampCollision=true;root.add(m);
      root.add(makeFlushSupport(new T.Vector3(...spec.bottom),new T.Vector3(...spec.top),spec.width,mat,0x4b356f));
    }
    root.updateMatrixWorld(true);return;
  }
  for(const spec of specs){
    const f=slopeFrame(spec,.5);if(!f)continue;
    let best=null,bestD=Infinity;
    for(const o of unused){const d=o.getWorldPosition(new T.Vector3()).distanceToSquared(f.mid);if(d<bestD){bestD=d;best=o;}}
    if(best){
      unused.delete(best);fallbackMat ||= Array.isArray(best.material)?best.material[0]:best.material;
      // Highlands, Outpost and Compound already have the exact original
      // OpenFire transform in the GLB. Do not re-orient them.
      if(id==="ruins"){
        best.geometry.computeBoundingBox();const sz=best.geometry.boundingBox.getSize(new T.Vector3()),basis=new T.Matrix4().makeBasis(f.right,f.up,f.fwd);
        best.position.copy(f.mid);best.quaternion.setFromRotationMatrix(basis);best.scale.set(spec.width/Math.max(.001,sz.x),1,f.run/Math.max(.001,sz.z));best.updateMatrixWorld(true);
      }
      best.visible=true;best.userData.visualRepairHidden=false;best.userData.rampRepair=true;
      best.userData.rampCollision={bottom:[...spec.bottom],top:[...spec.top],width:spec.width};
      root.add(makeOpenFireSupport(spec,Array.isArray(best.material)?best.material[0]:best.material));
    }else{
      const mat=fallbackMat?.clone?.()||new T.MeshStandardMaterial({color:0x6546a8,roughness:.82,metalness:.02});
      const m=makeSlopeMesh(spec,mat);if(m){root.add(m);root.add(makeOpenFireSupport(spec,mat));}
    }
  }
  root.updateMatrixWorld(true);
}function restoreSpireDishesOutward(root){
  if(root.userData.dishesRestored)return;root.userData.dishesRestored=true;root.updateMatrixWorld(true);
  const centers=[
    new T.Vector3(-31,0,-25),new T.Vector3(31,0,-25),
    new T.Vector3(-31,0,25),new T.Vector3(31,0,25)
  ],dishMaterials=new Set(["MI_Trim_01","MI_Trim_02","MI_Trim_03_Dark"]),axis=new T.Vector3(0,1,0);
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),centroid=new T.Vector3(),wp=new T.Vector3(),wn=new T.Vector3();
  const additions=[];
  root.traverse(o=>{
    if(!o.isMesh||!o.geometry?.attributes?.position||!dishMaterials.has(o.material?.name))return;
    const g=o.geometry,index=g.index,pos=g.attributes.position;if(!index)return;
    const src=index.array,keep=[],selected=centers.map(()=>[]);
    for(let i=0;i+2<src.length;i+=3){
      a.fromBufferAttribute(pos,src[i]).applyMatrix4(o.matrixWorld);
      b.fromBufferAttribute(pos,src[i+1]).applyMatrix4(o.matrixWorld);
      c.fromBufferAttribute(pos,src[i+2]).applyMatrix4(o.matrixWorld);
      centroid.copy(a).add(b).add(c).multiplyScalar(1/3);
      let ci=-1;
      for(let j=0;j<centers.length;j++){
        const cc=centers[j];
        if(Math.abs(centroid.x-cc.x)<=1.08&&Math.abs(centroid.z-cc.z)<=1.65&&centroid.y>=-.08&&centroid.y<=5.9){ci=j;break;}
      }
      if(ci<0)keep.push(src[i],src[i+1],src[i+2]);
      else selected[ci].push(src[i],src[i+1],src[i+2]);
    }
    if(selected.every(x=>!x.length))return;

    const remain=g.clone();remain.setIndex(keep);remain.computeBoundingBox();remain.computeBoundingSphere();o.geometry=remain;

    const inv=o.matrixWorld.clone().invert(),worldNormal=new T.Matrix3().getNormalMatrix(o.matrixWorld),
          localNormal=new T.Matrix3().getNormalMatrix(inv);
    for(let ci=0;ci<centers.length;ci++){
      const inds=selected[ci];if(!inds.length)continue;
      const dg=g.clone();dg.setIndex(inds);
      const dpos=dg.attributes.position,dnorm=dg.attributes.normal,used=new Set(inds),cc=centers[ci];
      for(const vi of used){
        wp.fromBufferAttribute(dpos,vi).applyMatrix4(o.matrixWorld).sub(cc).applyAxisAngle(axis,Math.PI).add(cc).applyMatrix4(inv);
        dpos.setXYZ(vi,wp.x,wp.y,wp.z);
        if(dnorm){
          wn.fromBufferAttribute(dnorm,vi).applyMatrix3(worldNormal).normalize().applyAxisAngle(axis,Math.PI).applyMatrix3(localNormal).normalize();
          dnorm.setXYZ(vi,wn.x,wn.y,wn.z);
        }
      }
      dpos.needsUpdate=true;if(dnorm)dnorm.needsUpdate=true;dg.computeBoundingBox();dg.computeBoundingSphere();
      const dish=new T.Mesh(dg,o.material);
      dish.name="ZD_SpireDish";dish.position.copy(o.position);dish.quaternion.copy(o.quaternion);dish.scale.copy(o.scale);
      dish.castShadow=o.castShadow;dish.receiveShadow=o.receiveShadow;dish.userData.exactMapAsset=true;dish.userData.spireDish=true;
      additions.push([o.parent,dish]);
    }
  });
  for(const [parent,dish] of additions)parent.add(dish);
  root.updateMatrixWorld(true);
}
function prepareVisual(id,root){
  root.userData.exactMapRoot=true;
  let accentLights=0;const lightBudget=IONFALL_LIGHT_BUDGET[id]??Infinity;
  root.traverse(o=>{
    o.userData.exactMapAsset=true;
    if(o.isLight){
      if(IONFALL.has(id)&&o.isDirectionalLight){o.visible=false;o.castShadow=false;return;}
      if(IONFALL.has(id)&&!o.isDirectionalLight&&accentLights++>=lightBudget){o.visible=false;o.castShadow=false;return;}
      o.castShadow=false;if("decay" in o)o.decay=2;return;
    }
    if(!o.isMesh||!o.geometry)return;
    o.frustumCulled=true;o.receiveShadow=true;o.castShadow=OPENFIRE.has(id);
    const mats=Array.isArray(o.material)?o.material:[o.material];
    for(const m of mats){if(!m)continue;if(m.map)m.map.colorSpace=T.SRGBColorSpace;if(m.emissiveMap)m.emissiveMap.colorSpace=T.SRGBColorSpace;}
  });
  applyExactMapTheme(id,root);
}
function ionfallRampSideGeometry(spec){
  const f=ionfallSurface(spec),horiz=f.high.clone().sub(f.low).setY(0);
  if(horiz.lengthSq()<1e-8)horiz.set(0,0,1);horiz.normalize();
  const side=new T.Vector3(-horiz.z,0,horiz.x).multiplyScalar(f.width*.5);
  const low=f.low.clone(),high=f.high.clone(),baseY=Math.min(-.03,low.y-.03);
  const ll=low.clone().add(side),lr=low.clone().sub(side),hl=high.clone().add(side),hr=high.clone().sub(side);
  const bll=new T.Vector3(ll.x,baseY,ll.z),blr=new T.Vector3(lr.x,baseY,lr.z),
        bhl=new T.Vector3(hl.x,baseY,hl.z),bhr=new T.Vector3(hr.x,baseY,hr.z);
  const capHl=hl.clone(),capHr=hr.clone();capHl.y-=.08;capHr.y-=.08;
  const v=[
    // left side
    ...bll.toArray(),...bhl.toArray(),...ll.toArray(), ...ll.toArray(),...bhl.toArray(),...hl.toArray(),
    // right side
    ...lr.toArray(),...hr.toArray(),...blr.toArray(), ...blr.toArray(),...hr.toArray(),...bhr.toArray(),
    // rear/high wall; stops slightly below the walkable top so it cannot snag
    // the capsule when transitioning from ramp to the upper platform.
    ...bhl.toArray(),...bhr.toArray(),...capHl.toArray(), ...capHl.toArray(),...bhr.toArray(),...capHr.toArray(),
  ];
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(v,3));
  g.computeBoundingBox();g.computeBoundingSphere();return g;
}
function registerIonfallRampCollision(w,_root,id){
  if(id!=="spire"&&id!=="foundry")return;
  const sideGeos=[];
  for(const spec of IONFALL_RAMP_SPECS[id]||[]){
    const f=ionfallSurface(spec),dir=f.high.clone().sub(f.low).setY(0).normalize(),
          high=f.high.clone().addScaledVector(dir,-.36);
    high.y=f.high.y;
    w.physics.addLiftSlope(f.low,high,f.width);
    sideGeos.push(ionfallRampSideGeometry(spec));
  }
  if(sideGeos.length){
    const merged=mergeGeometries(sideGeos,false);sideGeos.forEach(g=>g.dispose());
    if(merged)w.physics.setDetailCollider(merged);
  }
}
function registerOpenFireCollision(w,root,id){
  // Use the exported visual mesh itself as collision geometry. This keeps ramp
  // pitch/direction and cover dimensions identical to the original OpenFire
  // scene instead of approximating tilted ramps with axis-aligned steps.
  root.updateMatrixWorld(true);
  root.traverse(o=>{if(o.isMesh&&o.geometry)w.surfaces.push(o);});
  const merged=mergedCollisionGeometry(root);
  if(!merged)throw new Error("No collision geometry for OpenFire map");
  w.physics.setTriangleCollider(merged);
  if(id!=="highlands"&&id!=="outpost")for(const spec of OPENFIRE_SLOPES[id]||[])w.physics.addSlope(new T.Vector3(...spec.bottom),new T.Vector3(...spec.top),spec.width);
}
function mergedCollisionGeometry(root){
  const geos=[];
  root.updateMatrixWorld(true);
  root.traverse(o=>{
    if(!o.isMesh||!o.geometry?.attributes?.position||o.userData?.visualRepairHidden||(o.userData?.rampRepair&&!o.userData?.includeRampCollision))return;
    let g=o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    if(g.index){const n=g.toNonIndexed();g.dispose();g=n;}
    for(const name of Object.keys(g.attributes))if(name!=="position")g.deleteAttribute(name);
    geos.push(g);
  });
  if(!geos.length)return null;
  const merged=mergeGeometries(geos,false);
  for(const g of geos)g.dispose();
  if(!merged)return null;
  return merged;
}
function walkableHits(w,bbox,id){
  const size=bbox.getSize(new T.Vector3()),down=new T.Vector3(0,-1,0),dirs=[new T.Vector3(1,0,0),new T.Vector3(-1,0,0),new T.Vector3(0,0,1),new T.Vector3(0,0,-1)];
  const step=Math.max(5,Math.min(size.x,size.z)/13),points=[];
  const x0=bbox.min.x+step*.65,x1=bbox.max.x-step*.65,z0=bbox.min.z+step*.65,z1=bbox.max.z-step*.65;
  for(let x=x0;x<=x1;x+=step)for(let z=z0;z<=z1;z+=step){
    const hit=w.physics.raycast(new T.Vector3(x,bbox.max.y+5,z),down,size.y+12);
    if(!hit||hit.normal?.y<.45)continue;
    const p=hit.point.clone();p.y+=.06;
    let clear=true;
    for(const d of dirs)if(w.physics.raycast(new T.Vector3(p.x,p.y+.9,p.z),d,.55)){clear=false;break;}
    if(clear)points.push(p);
  }
  return points;
}
function farthest(points,count){
  if(!points.length)return [];
  const chosen=[points.reduce((a,b)=>a.lengthSq()>b.lengthSq()?a:b)];
  while(chosen.length<Math.min(count,points.length)){
    let best=null,score=-1;
    for(const p of points){if(chosen.includes(p))continue;let d=Infinity;for(const q of chosen)d=Math.min(d,p.distanceToSquared(q));if(d>score){score=d;best=p;}}
    if(!best)break;chosen.push(best);
  }
  return chosen;
}
function configureExternal(w,root,id){
  root.traverse(o=>{if(o.isMesh)w.surfaces.push(o);});
  const merged=mergedCollisionGeometry(root);if(!merged)throw new Error("No collision geometry for "+id);
  w.physics.setTriangleCollider(merged);
  const bbox=new T.Box3().setFromObject(root),size=bbox.getSize(new T.Vector3()),points=walkableHits(w,bbox,id);
  if(points.length<4)throw new Error("Insufficient walkable points for "+id);
  const spawnPts=farthest(points,Math.min(12,Math.max(8,points.length)));
  w.spawns.length=0;w.nodes.length=0;
  for(const p of points)w.node(p.x,p.y,p.z,"PATROL");
  for(const p of spawnPts){w.spawns.push(p.clone());w.node(p.x,p.y,p.z,"FLANK");}
  w.aiBounds={x:size.x*.5+.5,z:size.z*.5+.5};w.waterZones=[];w.voidStartY=bbox.min.y-6;w.voidSeconds=4;w.spawnYaw=Math.PI*.75;w.courseYaw=-Math.PI/2;
  w.trainingSpawn=w.spawns[0].clone();w.trainingYaw=0;w.trainingTargets=w.spawns.slice(1,8).map(p=>p.clone());
  while(w.trainingTargets.length<7)w.trainingTargets.push(points[(w.trainingTargets.length*7)%points.length].clone());
  w.courseSpawn=w.spawns[0].clone();
  const course=farthest(points,6),actions=["sprint","jump","dash","grapple","glide","combo"],labels=["SPRINT","PULO","DASH","GRAPPLE","GLIDE","COMBO • CHEGADA"];
  w.checkpoints=course.map((p,i)=>({p:p.clone().add(new T.Vector3(0,1,0)),label:labels[i],action:actions[i]}));
  const rm=new T.MeshBasicMaterial({color:0x8ff0dd});
  w.rings=w.checkpoints.map(c=>{const r=new T.Mesh(new T.TorusGeometry(Math.max(.55,Math.min(1.3,size.x/15)),.07,6,24),rm);r.position.copy(c.p);r.visible=false;w.root.add(r);return r;});
  w.regions=[["CENTRO",0,(bbox.min.y+bbox.max.y)*.5,0],["NORTE",0,bbox.min.y+.1,-size.z*.32],["SUL",0,bbox.min.y+.1,size.z*.32],["OESTE",-size.x*.32,bbox.min.y+.1,0],["LESTE",size.x*.32,bbox.min.y+.1,0]];
  w.preview={pos:[size.x*.68,Math.max(8,size.y*.72),size.z*.72],look:[0,bbox.min.y+size.y*.3,0]};
}
export function attachExactMap(w,id,{openfireCollision=false,externalCollision=false}={}){
  const task=sourceFor(id).then(source=>{
    if(!w.root?.parent)return null;
    const root=source;prepareVisual(id,root);if(id==="spire")restoreSpireDishesOutward(root);repairIonfallRamps(id,root);repairOpenFireSlopes(id,root);w.root.add(root);root.updateMatrixWorld(true);w.exactMapVisual=root;
    if(openfireCollision)registerOpenFireCollision(w,root,id);
    if(externalCollision)configureExternal(w,root,id);
    if(id==="spire"||id==="foundry")registerIonfallRampCollision(w,root,id);
    attachMapScenery(w,id,root);
    return root;
  });
  w.ready=Promise.all([w.ready||Promise.resolve(),task]).then(()=>w);return task;
}
export function prefetchExactMap(id){return sourceFor(id).then(()=>true);}
export function isExactMapAsset(o){return !!o?.userData?.exactMapAsset;}
export const EXACT_MAP_IDS=Object.freeze(Object.keys(DIRECT));
export const EXTERNAL_EXACT_MAP_IDS=Object.freeze([...EXTERNAL]);
