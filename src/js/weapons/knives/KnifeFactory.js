import {T,compact} from './ModelUtils.js';
import {KNIFE_SKINS,resolveKnifeSkin} from './KnifeSkins.js';
import {KarambitModel} from './KarambitModel.js';
import {KarambitModelV2} from './KarambitModelV2.js';
import {ButterflyModel} from './ButterflyModel.js';
import {TantoModel} from './TantoModel.js';
import {TacticalModel} from './TacticalModel.js';
const buildersV1={karambit:KarambitModel,butterfly:ButterflyModel,tanto:TantoModel,tactical:TacticalModel};
const buildersV2={...buildersV1,karambit:KarambitModelV2};
const owners=new WeakMap();
function texture(s,grip=false){
 const size=128,data=new Uint8Array(size*size*4),colors=s.colors.map(c=>new T.Color(c));
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x/(size-1),v=y/(size-1),noise=((x*73+y*151+x*y*19)%101)/100;
  let t=v,shade=.96+noise*.07;
  if(s.pattern==='marble'||s.pattern==='spectrum')t=(Math.sin(u*11+Math.sin(v*16)*2+v*14)+1)/2;
  if(s.pattern==='smoke'){const wave=Math.sin(u*17+Math.sin(v*13)*3+Math.sin(u*8+v*9)*2);t=Math.pow((wave+1)/2,6);shade=.82+noise*.12;}
  if(s.pattern==='ornament'){t=.55+.22*Math.sin(v*7);const braid=Math.abs(Math.sin(u*23+Math.sin(v*55)*2));shade=braid<.16?.54:1;}
  if(s.pattern==='brushed')t=.35+.25*v+noise*.08;
  if(grip){const n=((x+y)%8<2||(x-y+256)%8<2)?.63:1;const at=(y*size+x)*4;data[at]=data[at+1]=data[at+2]=Math.round(255*n);data[at+3]=255;continue;}
  const f=Math.max(0,Math.min(.999,t))*(colors.length-1),i=Math.floor(f);const c=colors[i].clone().lerp(colors[Math.min(i+1,colors.length-1)],f-i).multiplyScalar(shade).convertLinearToSRGB();const at=(y*size+x)*4;data[at]=Math.min(255,c.r*255);data[at+1]=Math.min(255,c.g*255);data[at+2]=Math.min(255,c.b*255);data[at+3]=255;
 }
 const tex=new T.DataTexture(data,size,size,T.RGBAFormat);tex.colorSpace=T.SRGBColorSpace;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;return tex;
}
export function createKnife(type='tactical',skinId='default',version='v1'){
 version=version==='v2'?'v2':'v1';const builders=version==='v2'?buildersV2:buildersV1;
 if(!Object.hasOwn(builders,type))type='tactical';
 const root=new T.Group();root.name=type;root.userData.knifeType=type;root.userData.knifeVersion=version;
 const material=(color,metalness,roughness)=>new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});
 const materials={blade:material(0xffffff,.78,.32),edge:material(0xd7e3e9,.85,.23),grip:material(0x20242a,.15,.73),insert:material(0x30353a,.25,.62),hardware:material(0x89969f,.72,.35),channel:material(0x252a30,.65,.41)};
 const gripTexture=texture(KNIFE_SKINS[type].default,true);gripTexture.repeat.set(9,9);materials.grip.map=gripTexture;
 const parts=builders[type](root,materials);compact(root);
 let bladeTexture=null,disposed=false;
 const knife={root,...parts,materials,type,version,skinId:'default',setSkin(id){
  if(disposed)return;this.skinId=resolveKnifeSkin(type,id);const s=KNIFE_SKINS[type][this.skinId];
  bladeTexture?.dispose();bladeTexture=texture(s);materials.blade.map=bladeTexture;materials.blade.roughness=s.roughness;materials.blade.needsUpdate=true;
  materials.grip.color.set(s.grip);materials.insert.color.set(type==='butterfly'?s.accent:s.grip).multiplyScalar(type==='butterfly'?1:1.3);materials.hardware.color.set(s.accent);
  materials.blade.emissive.set(s.pattern==='smoke'?s.colors[0]:0x000000);materials.blade.emissiveIntensity=s.pattern==='smoke'?.12:0;
  root.userData.knifeSkin=this.skinId;return this;
 },dispose(){if(disposed)return;disposed=true;const geometries=new Set();root.traverse(o=>{if(o.geometry)geometries.add(o.geometry)});geometries.forEach(g=>g.dispose());Object.values(materials).forEach(m=>m.dispose());bladeTexture?.dispose();gripTexture.dispose();owners.delete(root);}};
 knife.setSkin(skinId);owners.set(root,knife);return knife;
}
// Compatibility for existing callers of buildKnife()/disposeModel().
export function knifeForRoot(root){return owners.get(root);}
