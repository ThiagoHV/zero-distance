import * as T from "../../vendor/three.module.js";
import { GLTFLoader } from "../../vendor/GLTFLoader.js";
import { MeshoptDecoder } from "../../vendor/meshopt_decoder.module.js";

const URLS=Object.freeze({
  breakwater:new URL("../../assets/openfire/maps/compound.glb",import.meta.url).href,
  arena:new URL("../../assets/openfire/maps/arena.glb",import.meta.url).href,
  facility:new URL("../../assets/openfire/maps/facility.glb",import.meta.url).href,
  highlands:new URL("../../assets/openfire/maps/highlands.glb",import.meta.url).href,
  warehouse:new URL("../../assets/openfire/maps/warehouse.glb",import.meta.url).href,
  ruins:new URL("../../assets/openfire/maps/ruins.glb",import.meta.url).href,
  wasteland:new URL("../../assets/openfire/maps/wasteland.glb",import.meta.url).href,
  meridian:new URL("../../assets/ionfall/maps/station.glb",import.meta.url).href,
  spire:new URL("../../assets/ionfall/maps/spire.glb",import.meta.url).href,
  foundry:new URL("../../assets/ionfall/maps/foundry.glb",import.meta.url).href,
});
const OPENFIRE=new Set(["breakwater","arena","facility","highlands","warehouse","ruins","wasteland"]);
const loader=new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const cache=new Map();

function sourceFor(id){
  if(!URLS[id])return Promise.reject(new Error("Exact map asset missing: "+id));
  if(!cache.has(id))cache.set(id,new Promise((resolve,reject)=>{
    loader.load(URLS[id],g=>{
      g.scene.updateMatrixWorld(true);
      resolve(g.scene);
    },undefined,reject);
  }));
  return cache.get(id);
}
function proxyMaterial(){
  return new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,colorWrite:false,side:T.DoubleSide});
}
function physicsBox(w,size,pos){
  const mesh=new T.Mesh(new T.BoxGeometry(Math.max(.02,size.x),Math.max(.02,size.y),Math.max(.02,size.z)),proxyMaterial());
  mesh.position.copy(pos);
  mesh.userData.physicsProxy=true;
  w.root.add(mesh);
  w.physics.add(mesh);
  return mesh;
}
function stairCollision(w,mesh){
  const geo=mesh.geometry;
  geo.computeBoundingBox();
  const bb=geo.boundingBox;
  if(!bb)return false;
  const size=bb.getSize(new T.Vector3()),center=bb.getCenter(new T.Vector3());
  const q=mesh.getWorldQuaternion(new T.Quaternion());
  const ax=new T.Vector3(1,0,0).applyQuaternion(q);
  const ay=new T.Vector3(0,1,0).applyQuaternion(q);
  const az=new T.Vector3(0,0,1).applyQuaternion(q);
  const xTilt=Math.abs(ax.y),zTilt=Math.abs(az.y);
  if(Math.max(xTilt,zTilt)<.035)return false;
  const localRun=zTilt>=xTilt?new T.Vector3(0,0,1):new T.Vector3(1,0,0);
  const run=zTilt>=xTilt?size.z:size.x;
  const width=zTilt>=xTilt?size.x:size.z;
  const thick=size.y;
  const a=center.clone().addScaledVector(localRun,-run*.5).applyMatrix4(mesh.matrixWorld);
  const b=center.clone().addScaledVector(localRun,run*.5).applyMatrix4(mesh.matrixWorld);
  const up=ay.normalize().multiplyScalar(thick*.5);
  const ta=a.clone().add(up),tb=b.clone().add(up);
  let low=ta,high=tb;
  if(ta.y>tb.y){low=tb;high=ta;}
  const rise=high.y-low.y;
  if(rise<.08)return false;
  const dx=high.x-low.x,dz=high.z-low.z,horiz=Math.hypot(dx,dz);
  if(horiz<.08)return false;
  const steps=Math.max(2,Math.ceil(rise/.28)),seg=horiz/steps,base=low.y-.035;
  for(let i=0;i<steps;i++){
    const f=(i+.5)/steps,top=low.y+rise*(i+1)/steps;
    const cx=low.x+dx*f,cz=low.z+dz*f,h=Math.max(.04,top-base);
    const sx=Math.abs(dx)>=Math.abs(dz)?seg+.08:width;
    const sz=Math.abs(dx)>=Math.abs(dz)?width:seg+.08;
    physicsBox(w,new T.Vector3(sx,h,sz),new T.Vector3(cx,base+h*.5,cz));
    w.node(cx,top+.03,cz,"HIGH_GROUND");
  }
  return true;
}
function registerOpenFireCollision(w,root){
  root.updateMatrixWorld(true);
  root.traverse(o=>{
    if(!o.isMesh||!o.geometry)return;
    o.userData.exactMapAsset=true;
    o.castShadow=true;
    o.receiveShadow=true;
    w.surfaces.push(o);
    if(!stairCollision(w,o))w.physics.add(o);
  });
}
function prepareVisual(id,root){
  root.userData.exactMapRoot=true;
  root.traverse(o=>{
    if(!o.isMesh)return;
    o.userData.exactMapAsset=true;
    o.frustumCulled=true;
    if(OPENFIRE.has(id)){o.castShadow=true;o.receiveShadow=true;}
    else{o.castShadow=false;o.receiveShadow=true;}
    const mats=Array.isArray(o.material)?o.material:[o.material];
    for(const m of mats){
      if(!m)continue;
      if(m.map)m.map.colorSpace=T.SRGBColorSpace;
      if(m.emissiveMap)m.emissiveMap.colorSpace=T.SRGBColorSpace;
    }
  });
}
export function attachExactMap(w,id,{openfireCollision=false}={}){
  const task=sourceFor(id).then(source=>{
    if(!w.root?.parent)return null;
    const root=source.clone(true);
    prepareVisual(id,root);
    w.root.add(root);
    root.updateMatrixWorld(true);
    w.exactMapVisual=root;
    if(openfireCollision)registerOpenFireCollision(w,root);
    return root;
  });
  w.ready=Promise.all([w.ready||Promise.resolve(),task]).then(()=>w);
  return task;
}
export function prefetchExactMap(id){return sourceFor(id).then(()=>true);}
export function isExactMapAsset(o){return !!o?.userData?.exactMapAsset;}
export const EXACT_MAP_IDS=Object.freeze(Object.keys(URLS));
