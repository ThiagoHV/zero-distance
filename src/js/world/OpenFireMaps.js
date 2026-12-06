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
  w.checkpoints=pts.map((p,i)=>({p:new T.Vector3(...p),label:["SPRINT","PULO","DASH","GRAPPLE","GLIDE","COMBO â€¢ CHEGADA"][i],action:["sprint","jump","dash","grapple","glide","combo"][i]}));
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
      for(con¶»§q«^