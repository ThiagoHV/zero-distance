import * as T from '../../../vendor/three.module.js';
export {T};
export function part(root,name,x=0,y=0,z=0){const g=new T.Group();g.name=name;g.position.set(x,y,z);root.add(g);return g;}
export function mesh(parent,geometry,material,x=0,y=0,z=0){const m=new T.Mesh(geometry,material);m.position.set(x,y,z);parent.add(m);return m;}
export function outline(points){const s=new T.Shape();points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();return s;}
export function solid(parent,shape,depth,material,bevel=.003){const g=new T.ExtrudeGeometry(shape,{depth,steps:1,curveSegments:16,bevelEnabled:bevel>0,bevelSegments:1,bevelSize:bevel,bevelThickness:bevel});g.translate(0,0,-depth/2);return mesh(parent,g,material);}
export function box(parent,x,y,z,w,h,d,mat){return mesh(parent,new T.BoxGeometry(w,h,d),mat,x,y,z);}
export function screw(parent,x,y,z,mat,r=.009){const m=mesh(parent,new T.CylinderGeometry(r,r,.005,10),mat,x,y,z);m.rotation.x=Math.PI/2;const slot=box(parent,x,y,z+Math.sign(z)*.0035,r*1.1,.0018,.0015,mat);slot.material=mat;slot.rotation.z=.55;return m;}
export function ring(parent,x,y,r,tube,mat){return mesh(parent,new T.TorusGeometry(r,tube,8,40),mat,x,y,0);}
// Cross-section has a sharp cutting edge, broad grind, flat face and a spine bevel.
// Rows run from heel to tip. UVs stay stable when materials/skins change.
export function blade(parent,rows,mats,thickness=.012){
 const p=[],uv=[],idx=[],groups=[];const us=[0,.035,.29,.83,1],zs=[.0005,.0018,thickness,thickness,thickness*.48];
 for(const sign of [1,-1]) for(let j=0;j<rows.length;j++){
  const [ex,ey,sx,sy]=rows[j];const taper=j===rows.length-1?.08:1;
  us.forEach((u,k)=>{p.push(ex+(sx-ex)*u,ey+(sy-ey)*u,zs[k]*sign*taper);uv.push(u,j/(rows.length-1));});
 }
 const n=rows.length*5;
 for(let side=0;side<2;side++)for(let j=0;j<rows.length-1;j++)for(let k=0;k<4;k++){
  const a=side*n+j*5+k,b=a+5;const start=idx.length;
  idx.push(...(side?[a,b,a+1,a+1,b,b+1]:[a,a+1,b,a+1,b+1,b]));groups.push([start,6,k===0?1:0]);
 }
 for(let j=0;j<rows.length-1;j++)for(const k of [0,4]){const a=j*5+k,b=a+5;idx.push(a,b,a+n,b,b+n,a+n);groups.push([idx.length-6,6,1]);}
 for(const j of [0,rows.length-1])for(let k=0;k<4;k++){const a=j*5+k;idx.push(a,a+n,a+1,a+1,a+n,a+n+1);groups.push([idx.length-6,6,1]);}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();
 // Consolidate adjacent material ranges rather than issuing one draw call per quad.
 const ordered=[];for(let m=0;m<2;m++){const start=ordered.length;for(const [at,count,mi]of groups)if(mi===m)ordered.push(...idx.slice(at,at+count));geo.addGroup(start,ordered.length-start,m);}geo.setIndex(ordered);
 return mesh(parent,geo,[mats.blade,mats.edge]);
}
export function rowsBetween(edge,spine,n=24){return Array.from({length:n+1},(_,i)=>{const e=edge.getPoint(i/n),s=spine.getPoint(i/n);return[e.x,e.y,s.x,s.y];});}
export function curve(a,b,c,d){return new T.CubicBezierCurve(new T.Vector2(...a),new T.Vector2(...b),new T.Vector2(...c),new T.Vector2(...d));}
// Merge rigid meshes by material inside each part. Moving handle groups remain separate.
export function compact(root){
 for(const child of [...root.children])if(child.isGroup)compact(child);
 const buckets=new Map();for(const child of root.children)if(child.isMesh&&!Array.isArray(child.material)){
  if(!buckets.has(child.material))buckets.set(child.material,[]);buckets.get(child.material).push(child);
 }
 for(const [material,list]of buckets){if(list.length<2)continue;const pos=[],norm=[],uv=[];
  for(const m of list){m.updateMatrix();const g=(m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone());g.applyMatrix4(m.matrix);pos.push(...g.attributes.position.array);norm.push(...g.attributes.normal.array);uv.push(...(g.attributes.uv?.array||new Float32Array(g.attributes.position.count*2)));g.dispose();m.geometry.dispose();root.remove(m);}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));mesh(root,g,material);
 }
}
