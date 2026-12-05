import {T,part,solid,outline,blade,curve,rowsBetween,ring,mesh,screw,box} from './ModelUtils.js';
export function TacticalModel(root,m){
 const b=part(root,'blade'),guard=part(root,'guard',0,.16),handle=part(root,'handle'),pommel=part(root,'pommel',0,-.205),hardware=part(root,'hardware');
 blade(b,rowsBetween(curve([-.06,.17],[-.06,.40],[-.075,.52],[.052,.68]),curve([.052,.17],[.052,.36],[.052,.53],[.052,.68]),28),m,.014);
 // Recessed-looking fuller: dark channel with chamfered steel shoulders, both sides.
 for(const z of [-.0143,.0143]){
  const channel=solid(b,outline([[-.002,.24],[.026,.24],[.026,.47],[.019,.50],[-.002,.48]]),.001,m.channel,.001);channel.position.z=z;
  box(b,-.004,.36,z,.002,.24,.002,m.edge);
 }
 for(let i=0;i<9;i++)solid(b,outline([[.046,.215+i*.027],[.061,.218+i*.027],[.061,.230+i*.027],[.046,.238+i*.027]]),.017,m.blade,.001);
 const g=outline([[-.09,-.012],[.061,-.012],[.061,.014],[-.09,.014]]);solid(guard,g,.062,m.hardware,.004);ring(guard,.095,0,.033,.008,m.hardware);
 const core=mesh(handle,new T.CylinderGeometry(.044,.047,.35,12),m.grip,0,-.025);core.scale.z=.79;
 for(let i=0;i<6;i++){
  const segment=mesh(handle,new T.CylinderGeometry(.048,.048,.041,12),m.insert,0,.105-i*.054);segment.scale.z=.85;
  for(const x of [-1,1])box(handle,x*.045,.105-i*.054,0,.009,.035,.015,m.grip);
 }
 const cap=mesh(pommel,new T.CylinderGeometry(.051,.053,.028,12),m.hardware);cap.scale.z=.84;
 for(const z of [-.045,.045])screw(hardware,0,-.202,z,m.hardware,.012);
 return {blade:b,guard,handle,pommel,hardware};
}
