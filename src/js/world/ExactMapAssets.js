import * as T from "../../vendor/three.module.js";
import { GLTFLoader } from "../../vendor/GLTFLoader.js";
import { mergeGeometries } from "../../vendor/BufferGeometryUtils.js";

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
    ...[-1,1].flatMap(sx=>[-1,1].map(sz=>({pos:[22*sx,1.776,15.888*sz],size:[4,.5,8.944],rot:[-26.565*sz,0,0¶»§q«^