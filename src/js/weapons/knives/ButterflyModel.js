import {T,part,solid,outline,blade,curve,rowsBetween,screw,box} from './ModelUtils.js';
export function ButterflyModel(root,m){
 const b=part(root,'blade'),hardware=part(root,'hardware');
 blade(b,rowsBetween(curve([-.046,.155],[-.10,.24],[-.12,.42],[.018,.53]),curve([.032,.155],[.029,.32],[.036,.41],[.018,.53])),m,.01);
 const result={blade:b,hardware};
 for(const [name,side]of [['A',-1],['B',1]]){
  const pivot=part(root,'pivot'+name,side*.041,.15),h=part(pivot,'handle'+name);result['handle'+name]=h;result['pivot'+name]=pivot;
  const s=new T.Shape();s.moveTo(-.024,.008);s.quadraticCurveTo(-.035,-.08,-.02,-.19);s.quadraticCurveTo(-.005,-.29,.016,-.34);s.lineTo(.055,-.33);s.quadraticCurveTo(.022,-.16,.025,-.015);s.quadraticCurveTo(.02,.026,-.008,.025);s.closePath();
  for(const [x,y,r]of [[.001,-.057,.008],[.004,-.088,.007],[.027,-.295,.007]]){const hole=new T.Path();hole.absarc(x,y,r,0,Math.PI*2,true);s.holes.push(hole);}
  solid(h,s,.04,m.grip,.003);
  const ins=new T.Shape();ins.moveTo(-.012,-.115);ins.quadraticCurveTo(-.01,-.21,.018,-.278);ins.quadraticCurveTo(.031,-.289,.035,-.273);ins.quadraticCurveTo(.011,-.18,.014,-.117);ins.closePath();solid(h,ins,.049,m.insert,.002);
  for(const z of [-.028,.028]){screw(pivot,0,0,z,m.hardware,.014);screw(h,.036,-.32,z,m.hardware,.007);}
  for(let j=0;j<5;j++)box(h,-.024,-.022-j*.012,0,.006,.004,.042,m.hardware);
 }
 const latch=part(result.handleB,'latch',.046,-.33);solid(latch,outline([[0,.008],[.041,.008],[.041,-.012],[.027,-.012],[.027,-.003],[0,-.003]]),.014,m.hardware,.002);
 return result;
}
