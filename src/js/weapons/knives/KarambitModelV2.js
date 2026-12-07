import {T,part,solid,outline,blade,curve,rowsBetween,ring,screw,box} from './ModelUtils.js';
export function KarambitModelV2(root,m){
 const b=part(root,'blade'),handle=part(root,'handle'),hardware=part(root,'hardware');
 blade(b,rowsBetween(curve([-.050,.12],[-.095,.24],[-.215,.23],[-.315,.39]),curve([.052,.15],[.045,.43],[-.185,.53],[-.315,.39]),36),m,.013);
 const s=new T.Shape();s.moveTo(.045,.16);s.bezierCurveTo(.065,.08,.065,-.06,.025,-.18);s.lineTo(-.045,-.18);s.lineTo(-.063,-.14);
 for(let i=0;i<3;i++){const y=-.12+i*.077;s.quadraticCurveTo(-.01,y+.02,-.064,y+.055);}s.lineTo(-.065,.145);s.closePath();solid(handle,s,.053,m.grip,.005);
 solid(handle,outline([[-.012,-.135],[.024,-.13],[.043,.10],[.005,.108]]),.063,m.insert,.0015);
 for(let i=0;i<10;i++)box(hardware,.052,.12-i*.025,0,.008,.008,.058,m.grip);
 const r=part(root,'ring',-.005,-.234);ring(r,0,0,.059,.012,m.hardware);
 screw(hardware,.005,.115,.034,m.hardware);screw(hardware,-.01,-.15,.035,m.hardware);
 return {blade:b,handle,ring:r,hardware};
}
