import {part,solid,outline,blade,screw,box} from './ModelUtils.js';
export function TantoModel(root,m){
 const b=part(root,'blade'),handle=part(root,'handle'),guard=part(root,'guard',0,.145),hardware=part(root,'hardware');
 blade(b,[[-.047,.15,.042,.15],[-.047,.20,.042,.20],[-.047,.31,.042,.31],[-.047,.43,.042,.43],[-.043,.475,.042,.49],[.042,.55,.042,.55]],m,.012);
 solid(handle,outline([[-.047,.13],[.045,.13],[.043,.07],[.038,-.11],[.05,-.165],[.027,-.18],[-.048,-.17],[-.045,-.10],[-.053,.04]]),.061,m.grip,.005);
 solid(handle,outline([[-.031,.10],[.025,.10],[.021,-.12],[-.025,-.13],[-.033,-.08]]),.071,m.insert,.002);
 for(let i=0;i<7;i++)for(const z of [-.038,.038]){const r=box(handle,-.001,.065-i*.027,z,.063,.003,.003,m.grip);r.rotation.z=-.2;}
 solid(guard,outline([[-.077,-.01],[.068,-.01],[.075,.016],[-.067,.021]]),.083,m.hardware,.003);
 solid(hardware,outline([[-.047,-.164],[.049,-.164],[.044,-.185],[-.04,-.19]]),.068,m.hardware,.003);
 for(const z of [-.041,.041]){screw(hardware,0,.096,z,m.hardware);screw(hardware,0,-.145,z,m.hardware);}
 return {blade:b,handle,guard,hardware};
}
