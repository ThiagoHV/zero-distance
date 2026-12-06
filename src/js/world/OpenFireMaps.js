import * as T from "../../vendor/three.module.js";
import { attachExactMap } from "./ExactMapAssets.js";

function spawns(w,pts){
  for(const p of pts){
    const v=p instanceof T.Vector3?p.clone():new T.Vector3(...p);
    w.spawns.push(v);w.node(v.x,v.y+.03,v.z,"FLANK");
  }
}
function courseRings(w,bounds,highs=[]){
  const sx=bounds[0]*.34,sz=bounds[1]*.34;
  const pts=[
    [-sx,1,sz],[-sx*.5,1,sz],[0,1,sz*.65],
    [sx*.25,Math.max(1,Math.min(6,highs[0]?.y||2)),0],
    [sx*.65,Math.max(1,Math.min(5,highs[1]?.y||2)),-sz*.35],
    [sx,1,-sz],
  ];
  w.checkpoints=pts.map((p,i)=>({p:new T.Vector3(...p),label:["SPRINT","PULO","DASH","GRAPPLE","GLIDE","COMBO • CHEGADA"][i],action:["sprint","jump","dash","grapple","glide","combo"][i]}));
  const mat=new T.MeshBasicMaterial({color:0x8ff0dd});
  w.rings=w.checkpoints.map(c=>{const r=new T.Mesh(new T.TorusGeometry(1.3,.09,6,24),mat);r.position.copy(c.p);r.visible=false;w.root.add(r);return r;});
}
function patrolGrid(w,bounds,step){
  const minX=-bounds[0]*.42,maxX=bounds[0]*.42,minZ=-bounds[1]*.42,maxZ=bounds[1]*.42;
  const down=new T.Vector3(0,-1,0),dirs=[new T.Vector3(1,0,0),new T.Vector3(-1,0,0),new T.Vector3(0,0,1),new T.Vector3(0,0,-1)];
  for(let x=minX;x<=maxX;x+=step)for(let z=minZ;z<=maxZ;z+=step){
    if(w.physics.triangleCollider){
      const hit=w.physics.raycast(new T.Vector3(x,40,z),down,80);
      if(!hit||hit.normal?.y<.45)continue;
      const p=hit.point.clone();p.y+=.05;
      let clear=true;
      for(const d of dirs)if(w.physics.raycast(new T.Vector3(p.x,p.y+.9,p.z),d,.6)){clear=false;break;}
      if(clear)w.node(p.x,p.y,p.z,"PATROL");
      continue;
    }
    const p=new T.Vector3(x,.05,z);let blocked=false;
    for(const b of w.physics.query(p,.5)){
      if(b.containsPoint(new T.Vector3(x,1,z))){blocked=true;break;}
    }
    if(!blocked)w.node(x,.05,z,"PATROL");
  }
}
function finish(w,bounds,highs=[]){
  w.aiBounds={x:bounds[0]*.5-.8,z:bounds[1]*.5-.8};
  w.waterZones=[];w.voidStartY=-8;w.voidSeconds=4;w.spawnYaw=Math.PI*.75;w.courseYaw=-Math.PI/2;
  const a=w.spawns[0]||new T.Vector3();
  w.trainingSpawn=a.clone();w.trainingYaw=0;
  w.trainingTargets=[...highs,...w.spawns.slice(1)].slice(0,7).map(v=>v.clone());
  while(w.trainingTargets.length<7)w.trainingTargets.push(new T.Vector3((w.trainingTargets.length-3)*4,.05,0));
  w.courseSpawn=a.clone();
  courseRings(w,bounds,highs);
  w.regions=[["CENTRO",0,.05,0],["NORTE",0,.05,-bounds[1]*.32],["SUL",0,.05,bounds[1]*.32],["OESTE",-bounds[0]*.32,.05,0],["LESTE",bounds[0]*.32,.05,0]];
}
function padVisual(w,p){
  const color=p.label.includes("EXPRESS")?0xffa85b:p.label.includes("CENTER")?0xc2a4ef:0x78f1df;
  const base=new T.Mesh(new T.CylinderGeometry(1.18,1.18,.09,28),new T.MeshStandardMaterial({color:0x17272c,roughness:.5,metalness:.28,emissive:color,emissiveIntensity:.16}));
  base.position.set(p.x,p.y+.055,p.z);w.root.add(base);
  const ring=new T.Mesh(new T.TorusGeometry(.84,.07,7,32),new T.MeshBasicMaterial({color,transparent:true,opacity:.95}));
  ring.rotation.x=-Math.PI/2;ring.position.set(p.x,p.y+.125,p.z);w.root.add(ring);
  const inner=new T.Mesh(new T.TorusGeometry(.47,.035,6,28),new T.MeshBasicMaterial({color,transparent:true,opacity:.58}));
  inner.rotation.x=-Math.PI/2;inner.position.set(p.x,p.y+.128,p.z);w.root.add(inner);
  w.mapAnimated.push({type:"compoundPad",ring,inner,baseY:p.y+.125,innerY:p.y+.128,phase:p.x+p.z});
}
function pad(w,x,z,vx,vy,vz,label,target){
  const p=w.pad(x,0,z,vx,vy,vz,label,target);padVisual(w,p);return p;
}
function compoundPads(w){
  pad(w,-9,-18,-5.29,23,0,"NW ROOFTOP",new T.Vector3(-18,4.42,-18));
  pad(w,9,-18,5.29,23,0,"NE ROOFTOP",new T.Vector3(18,4.42,-18));
  pad(w,-18,9,0,23,5.29,"SW ROOFTOP",new T.Vector3(-18,4.42,18));
  pad(w,18,9,0,23,5.29,"SE ROOFTOP",new T.Vector3(18,4.42,18));
  pad(w,0,10,0,18.9,-8.33,"CENTER ROOF",new T.Vector3(0,5.42,0));
  pad(w,0,-10,0,18.9,8.33,"CENTER ROOF",new T.Vector3(0,5.42,0));
  pad(w,-27,0,27,24,0,"EAST EXPRESS",new T.Vector3(27,.05,0));
  pad(w,27,0,-27,24,0,"WEST EXPRESS",new T.Vector3(-27,.05,0));
}
const SPECS={
  breakwater:{
    bounds:[64,64],
    spawns:[[-26,.05,-26],[26,.05,26],[-26,.05,26],[26,.05,-26],[0,.05,-27],[0,.05,27],[-18,.05,-18],[18,.05,18]],
    highs:[[0,5.42,0],[-18,4.42,-18],[18,4.42,-18],[-18,4.42,18],[18,4.42,18]],
    pads:true,
  },
  facility:{
    bounds:[70,50],
    spawns:[[-30,.05,18],[-28,.05,20],[-32,.05,16],[-30,.05,14],[-30,.05,-18],[-24,.05,-16],[0,.05,18],[6,.05,-18],[-2,.05,-16],[26,.05,14],[30,.05,-16],[22,.05,4],[10,.05,20],[18,.05,-10],[30,.05,18],[30,.05,-18],[28,.05,8],[28,.05,-8],[22,.05,18],[22,.05,-18]],
    highs:[],
  },
  highlands:{
    bounds:[60,60],
    spawns:[[-24,.05,0],[24,.05,0],[0,.05,-24],[0,.05,24],[-22,.05,22],[22,.05,-22],[-20,3.1,-20],[20,3.1,20],[0,6.1,0]],
    highs:[[0,6.1,0],[-20,3.1,-20],[20,3.1,20]],
  },
  warehouse:{
    bounds:[50,50],
    spawns:[[-20,.05,-20],[20,.05,20],[-20,.05,20],[20,.05,-20],[0,.05,-21],[0,.05,21],[-21,.05,0],[21,.05,0]],
    highs:[],
  },
  ruins:{
    bounds:[56,56],
    spawns:[[-22,.05,-22],[22,.05,22],[-22,.05,22],[22,.05,-22],[0,.05,-24],[0,.05,24],[-24,.05,0],[24,.05,0]],
    highs:[[0,2.6,0]],
  },
  wasteland:{
    bounds:[440,440],
    spawns:Array.from({length:32},(_,i)=>{const ring=[55,105,160,195][i%4],a=Math.PI*2*(Math.floor(i/4)*4+i%4*.55)/32;return [Math.cos(a)*ring,.05,Math.sin(a)*ring];}),
    highs:[],
  },
  outpost:{bounds:[130,130],spawns:[[-55,.05,-55],[55,.05,55],[-55,.05,55],[55,.05,-55],[0,.05,-58],[0,.05,58],[-58,.05,0],[58,.05,0]],highs:[[42,3.1,42],[-46,2.6,-46]]},
  badlands:{bounds:[140,140],spawns:[[-60,.05,-60],[60,.05,60],[-60,.05,60],[60,.05,-60],[0,.05,-62],[0,.05,62],[-62,.05,0],[62,.05,0]],highs:[]},
};
export const OPENFIRE_MAP_IDS=Object.freeze(Object.keys(SPECS));

export function buildOpenFireMap(w,id){
  const spec=SPECS[id];if(!spec)throw new Error("Unknown OpenFire map: "+id);
  w.mapAnimated=[];
  spawns(w,spec.spawns);
  const highs=spec.highs.map(p=>new T.Vector3(...p));
  for(const p of highs)w.node(p.x,p.y,p.z,"HIGH_GROUND");
  if(spec.pads)compoundPads(w);
  finish(w,spec.bounds,highs);
  const task=attachExactMap(w,id,{openfireCollision:true}).then(()=>{
    patrolGrid(w,spec.bounds,id==="wasteland"?11:9);
    return w;
  });
  w.ready=task;
}

export function animateOpenFireMap(w,time){
  for(const a of w.mapAnimated||[]){
    if(a.type!=="compoundPad")continue;
    a.ring.rotation.z=time*.9;a.inner.rotation.z=-time*.65;
    const bob=Math.sin(time*2.5+a.phase)*.018;
    a.ring.position.y=a.baseY+bob;a.inner.position.y=a.innerY-bob*.55;
  }
}
