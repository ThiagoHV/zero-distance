import { attachExactMap, EXTERNAL_EXACT_MAP_IDS } from "./ExactMapAssets.js";
export const EXTERNAL_MAP_IDS=EXTERNAL_EXACT_MAP_IDS;
export function buildExternalMap(w,id){
  w.mapAnimated=[];
  w.ready=attachExactMap(w,id,{externalCollision:true});
}
export function animateExternalMap(_w,_time){}
