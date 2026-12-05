const PI=Math.PI,TAU=PI*2;
const BASE={x:.31,y:-.30,z:-.72,rx:.12,ry:-.25,rz:-.35,mx:0,my:0,mz:0,mrx:0,mry:0,mrz:0,pa:0,pb:0};
const clamp01=v=>Math.max(0,Math.min(1,v));
const smooth=t=>{t=clamp01(t);return t*t*(3-2*t)};
const smoother=t=>{t=clamp01(t);return t*t*t*(t*(t*6-15)+10)};
const withBase=p=>({...BASE,...p});
const K=(t,p)=>({t,p:withBase(p)});
function mix(a,b,t){const o={};for(const k of Object.keys(BASE))o[k]=a[k]+(b[k]-a[k])*t;return o;}
function sample(frames,t){
 t=clamp01(t);if(t<=frames[0].t)return frames[0].p;if(t>=frames.at(-1).t)return frames.at(-1).p;
 for(let i=1;i<frames.length;i++)if(t<=frames[i].t){const a=frames[i-1],b=frames[i],u=smoother((t-a.t)/(b.t-a.t));return mix(a.p,b.p,u)}
 return frames.at(-1).p;
}
function apply(knife,p,reduced=false){
 const f=reduced?0.35:1,b=BASE;
 const adj={};for(const k of Object.keys(BASE))adj[k]=b[k]+(p[k]-b[k])*f;
 knife.group.position.set(adj.x,adj.y,adj.z);knife.group.rotation.set(adj.rx,adj.ry,adj.rz);
 knife.root.position.set(adj.mx,adj.my,adj.mz);knife.root.rotation.set(adj.mrx,adj.mry,adj.mrz);
 if(knife.asset.pivotA)knife.asset.pivotA.rotation.z=adj.pa;
 if(knife.asset.pivotB)knife.asset.pivotB.rotation.z=adj.pb;
}
const idle=[K(0,{})];

const SEQ={
 // KARAMBIT / TALON ---------------------------------------------------------
 karambitDraw:[K(0,{x:.49,y:-.53,z:-.58,rx:.95,ry:-.55,rz:-1.55,mrz:-2.3}),K(.24,{x:.25,y:-.23,z:-.66,rx:-.05,ry:-.1,rz:.15,mrz:-.65}),K(.52,{x:.36,y:-.25,z:-.68,rx:.15,ry:-.3,rz:-.5,mrz:.35}),K(.78,{x:.29,y:-.31,z:-.71,rx:.08,ry:-.22,rz:-.28,mrz:.05}),K(1,{})],
 talonDraw:[K(0,{x:.55,y:-.46,z:-.62,rx:.4,ry:-.95,rz:-1.1,mrz:-PI}),K(.2,{x:.27,y:-.20,z:-.63,rx:-.15,ry:.15,rz:.2,mrz:-1.15}),K(.48,{x:.24,y:-.29,z:-.69,rx:.18,ry:-.1,rz:-.7,mrz:.65}),K(.72,{x:.34,y:-.27,z:-.70,rx:.08,ry:-.3,rz:-.25,mrz:.1}),K(1,{})],
 karambitInspect:[K(0,{}),K(.15,{x:.19,y:-.18,z:-.58,rx:-.05,ry:-.55,rz:.18,mrz:.35}),K(.34,{x:.08,y:-.11,z:-.52,rx:-.12,ry:-.9,rz:.42,mrz:1.15}),K(.52,{x:.10,y:-.08,z:-.50,rx:-.15,ry:-.52,rz:.3,mrz:1.75}),K(.68,{x:.16,y:-.15,z:-.57,rx:.02,ry:-.15,rz:-.1,mrz:.75}),K(.84,{x:.27,y:-.25,z:-.68,rx:.08,ry:-.25,rz:-.28,mrz:.15}),K(1,{})],
 talonInspect:[K(0,{}),K(.12,{x:.22,y:-.19,z:-.60,rx:.05,ry:-.45,rz:.15,mrz:.3}),K(.28,{x:.09,y:-.11,z:-.52,rx:-.18,ry:-.78,rz:.48,mrz:1.1}),K(.47,{x:.04,y:-.09,z:-.48,rx:-.25,ry:-.2,rz:.65,mrz:2.05}),K(.62,{x:.12,y:-.16,z:-.56,rx:.02,ry:.15,rz:.3,mrz:1.1}),K(.82,{x:.26,y:-.26,z:-.68,rx:.09,ry:-.22,rz:-.25,mrz:.15}),K(1,{})],
 talonRareInspect:[K(0,{}),K(.12,{x:.19,y:-.20,z:-.61,rx:.0,ry:-.35,rz:.25,mrz:.3}),K(.25,{x:.06,y:-.08,z:-.48,rx:-.35,ry:.2,rz:.95,mrz:1.6}),K(.42,{x:.02,y:-.03,z:-.44,rx:-.2,ry:.55,rz:1.15,mrz:TAU*.55}),K(.58,{x:.10,y:-.10,z:-.50,rx:-.1,ry:-.25,rz:.45,mrz:TAU}),K(.76,{x:.20,y:-.19,z:-.59,rx:.02,ry:-.55,rz:.05,mrz:TAU+.55}),K(1,{})],
 karambitSlash:[K(0,{}),K(.16,{x:.20,y:-.37,z:-.60,rx:.55,ry:-.1,rz:-1.2,mrz:-.55}),K(.38,{x:.47,y:-.12,z:-.46,rx:-.35,ry:.45,rz:.85,mrz:.95}),K(.62,{x:.37,y:-.22,z:-.62,rx:.05,ry:-.05,rz:-.55,mrz:.35}),K(1,{})],
 karambitStab:[K(0,{}),K(.18,{x:.39,y:-.18,z:-.58,rx:-.3,ry:-.15,rz:.35,mrz:.7}),K(.42,{x:.18,y:.02,z:-.30,rx:-1.0,ry:.05,rz:.15,mrz:1.2}),K(.68,{x:.28,y:-.17,z:-.58,rx:-.05,ry:-.2,rz:-.15,mrz:.35}),K(1,{})],
 talonSlash:[K(0,{}),K(.15,{x:.42,y:-.32,z:-.58,rx:.45,ry:-.55,rz:-1.05,mrz:-.7}),K(.36,{x:.12,y:-.12,z:-.42,rx:-.4,ry:.38,rz:.9,mrz:1.2}),K(.64,{x:.33,y:-.24,z:-.63,rx:.1,ry:-.2,rz:-.45,mrz:.35}),K(1,{})],
 talonStab:[K(0,{}),K(.17,{x:.22,y:-.22,z:-.56,rx:.2,ry:-.4,rz:.2,mrz:.5}),K(.4,{x:.26,y:.04,z:-.28,rx:-.95,ry:.12,rz:.38,mrz:1.55}),K(.68,{x:.29,y:-.17,z:-.57,rx:-.05,ry:-.18,rz:-.12,mrz:.45}),K(1,{})],

 // HUNTSMAN / PARACORD ------------------------------------------------------
 huntsmanDraw:[K(0,{x:.50,y:-.52,z:-.56,rx:1.05,ry:-.55,rz:-1.0,mrz:-.35}),K(.24,{x:.36,y:-.16,z:-.60,rx:-.28,ry:-.08,rz:.28,mrz:.45}),K(.52,{x:.24,y:-.18,z:-.62,rx:-.16,ry:-.34,rz:.18,mrz:.15}),K(.78,{x:.32,y:-.27,z:-.69,rx:.06,ry:-.28,rz:-.28,mrz:.03}),K(1,{})],
 paracordInspect1:[K(0,{}),K(.18,{x:.18,y:-.16,z:-.58,rx:-.08,ry:-.5,rz:.2,mrz:.15}),K(.38,{x:.12,y:-.06,z:-.48,rx:-.22,ry:-.7,rz:.1,mrz:.55}),K(.58,{x:.16,y:-.10,z:-.51,rx:-.16,ry:-.15,rz:.18,mrz:.9}),K(.78,{x:.25,y:-.21,z:-.62,rx:.02,ry:-.35,rz:-.1,mrz:.25}),K(1,{})],
 paracordInspect2:[K(0,{}),K(.15,{x:.21,y:-.19,z:-.58,rx:.15,ry:-.25,rz:.25,mrz:.3}),K(.33,{x:.10,y:-.06,z:-.46,rx:-.4,ry:.15,rz:.95,mrz:1.6}),K(.5,{x:.13,y:-.08,z:-.48,rx:-.1,ry:-.55,rz:.1,mrz:PI}),K(.7,{x:.19,y:-.14,z:-.55,rx:.1,ry:-.35,rz:-.35,mrz:3.8}),K(.86,{x:.28,y:-.25,z:-.67,rx:.08,ry:-.27,rz:-.28,mrz:.15}),K(1,{})],
 paracordSlash:[K(0,{}),K(.15,{x:.20,y:-.30,z:-.56,rx:.45,ry:-.55,rz:-1.0,mrz:-.35}),K(.38,{x:.49,y:-.12,z:-.43,rx:-.35,ry:.25,rz:.82,mrz:.7}),K(.66,{x:.34,y:-.23,z:-.62,rx:.05,ry:-.18,rz:-.42,mrz:.18}),K(1,{})],
 paracordStab:[K(0,{}),K(.17,{x:.25,y:-.23,z:-.55,rx:.2,ry:-.2,rz:.05,mrz:.2}),K(.42,{x:.23,y:.02,z:-.29,rx:-.9,ry:.05,rz:.12,mrz:.55}),K(.7,{x:.29,y:-.17,z:-.58,rx:-.06,ry:-.22,rz:-.18,mrz:.15}),K(1,{})],

 // SURVIVAL / KUKRI / FALCHION --------------------------------------------
 kukriDraw:[K(0,{x:.53,y:-.49,z:-.58,rx:.85,ry:-.45,rz:-1.0,mrz:-.6}),K(.23,{x:.35,y:-.18,z:-.60,rx:-.28,ry:-.1,rz:.25,mrz:.25}),K(.52,{x:.23,y:-.20,z:-.63,rx:-.12,ry:-.28,rz:.08,mrz:.45}),K(.78,{x:.31,y:-.27,z:-.69,rx:.06,ry:-.28,rz:-.28,mrz:.08}),K(1,{})],
 kukriRareDraw:[K(0,{x:.52,y:-.48,z:-.60,rx:.65,ry:-.8,rz:-1.4,mrz:-1.8}),K(.19,{x:.28,y:-.20,z:-.58,rx:-.2,ry:.2,rz:.7,mrz:-.5}),K(.4,{x:.18,y:-.09,z:-.48,rx:-.5,ry:.45,rz:1.05,mrz:2.1}),K(.62,{x:.27,y:-.18,z:-.58,rx:-.05,ry:-.5,rz:.15,mrz:3.7}),K(.82,{x:.34,y:-.27,z:-.68,rx:.08,ry:-.3,rz:-.25,mrz:.25}),K(1,{})],
 survivalRareDraw:[K(0,{x:.48,y:-.52,z:-.60,rx:1.1,ry:-.25,rz:-.9,mrz:-.3}),K(.18,{x:.20,y:-.15,z:-.56,rx:-.15,ry:.15,rz:.35,mrz:.6}),K(.34,{x:.18,y:.13,z:-.42,rx:-1.1,ry:.4,rz:1.0,mry:PI*.5,mrz:PI}),K(.5,{x:.24,y:.24,z:-.38,rx:-1.45,ry:-.25,rz:.5,mry:PI,mrz:TAU}),K(.66,{x:.18,y:-.02,z:-.46,rx:-.45,ry:.3,rz:.8,mry:PI*1.4,mrz:TAU*1.25}),K(.82,{x:.31,y:-.22,z:-.62,rx:.0,ry:-.35,rz:-.15,mry:0,mrz:.35}),K(1,{})],
 falchionInspect:[K(0,{}),K(.16,{x:.18,y:-.16,z:-.56,rx:-.1,ry:-.45,rz:.25,mrz:.2}),K(.33,{x:.08,y:-.05,z:-.46,rx:-.45,ry:.15,rz:1.0,mrz:1.45}),K(.5,{x:.10,y:-.03,z:-.44,rx:-.2,ry:.45,rz:.9,mrz:PI}),K(.65,{x:.14,y:-.10,z:-.50,rx:.0,ry:-.15,rz:.35,mrz:4.4}),K(.82,{x:.27,y:-.24,z:-.65,rx:.06,ry:-.28,rz:-.18,mrz:.45}),K(1,{})],
 falchionRareInspect:[K(0,{}),K(.18,{x:.14,y:-.14,z:-.54,rx:-.16,ry:-.5,rz:.28,mrz:.35}),K(.34,{x:.07,y:.00,z:-.42,rx:-.72,ry:-.15,rz:.2,mrz:1.25}),K(.52,{x:.04,y:.02,z:-.40,rx:-.82,ry:.2,rz:.0,mrz:2.15}),K(.68,{x:.11,y:-.08,z:-.48,rx:-.28,ry:-.45,rz:.15,mrz:2.7}),K(.84,{x:.25,y:-.23,z:-.64,rx:.04,ry:-.28,rz:-.18,mrz:.4}),K(1,{})],
 falchionSlash:[K(0,{}),K(.14,{x:.21,y:-.31,z:-.56,rx:.55,ry:-.3,rz:-1.0,mrz:-.4}),K(.36,{x:.48,y:-.10,z:-.42,rx:-.3,ry:.35,rz:.9,mrz:.7}),K(.62,{x:.35,y:-.22,z:-.61,rx:.07,ry:-.15,rz:-.42,mrz:.2}),K(1,{})],
 falchionStab:[K(0,{}),K(.17,{x:.24,y:-.21,z:-.54,rx:.25,ry:-.2,rz:.12,mrz:.15}),K(.4,{x:.22,y:.02,z:-.27,rx:-.95,ry:.08,rz:.12,mrz:.55}),K(.68,{x:.29,y:-.17,z:-.57,rx:-.04,ry:-.2,rz:-.15,mrz:.16}),K(1,{})],

 // BUTTERFLY ---------------------------------------------------------------
 butterflyDraw1:[K(0,{x:.49,y:-.50,z:-.58,rx:.75,ry:-.55,rz:-1.2,mrz:-.8,pa:PI*.9,pb:-PI*.9}),K(.18,{x:.28,y:-.18,z:-.58,rx:-.2,ry:.12,rz:.55,mrz:.7,pa:PI*.55,pb:-PI*.55}),K(.38,{x:.17,y:-.08,z:-.46,rx:-.55,ry:.4,rz:1.0,mrz:2.1,pa:PI,pb:-PI}),K(.58,{x:.26,y:-.17,z:-.57,rx:-.05,ry:-.45,rz:.1,mrz:3.7,pa:PI*.35,pb:-PI*.35}),K(.78,{x:.34,y:-.27,z:-.68,rx:.08,ry:-.28,rz:-.25,mrz:.2,pa:.12,pb:-.12}),K(1,{})],
 butterflyDraw2:[K(0,{x:.52,y:-.50,z:-.60,rx:.95,ry:-.35,rz:-1.0,mrz:-.3,pa:PI,pb:-PI}),K(.2,{x:.22,y:-.13,z:-.52,rx:-.35,ry:.3,rz:.9,mrz:1.2,pa:PI*.4,pb:-PI*.4}),K(.42,{x:.12,y:-.05,z:-.45,rx:-.55,ry:-.2,rz:1.1,mrz:2.8,pa:PI,pb:-PI}),K(.62,{x:.23,y:-.15,z:-.56,rx:-.08,ry:-.4,rz:.2,mrz:4.2,pa:PI*.25,pb:-PI*.25}),K(.82,{x:.32,y:-.27,z:-.68,rx:.08,ry:-.27,rz:-.24,mrz:.2,pa:.08,pb:-.08}),K(1,{})],
 butterflyInspect1:[K(0,{}),K(.12,{x:.20,y:-.17,z:-.56,rx:-.08,ry:-.42,rz:.2,mrz:.2}),K(.28,{x:.09,y:-.05,z:-.46,rx:-.45,ry:.28,rz:.95,mrz:1.25,pa:PI*.7,pb:-PI*.7}),K(.45,{x:.06,y:-.03,z:-.42,rx:-.2,ry:-.1,rz:.72,mrz:2.7,pa:PI,pb:-PI}),K(.62,{x:.13,y:-.09,z:-.49,rx:-.1,ry:-.45,rz:.25,mrz:4.1,pa:PI*.45,pb:-PI*.45}),K(.8,{x:.25,y:-.22,z:-.63,rx:.04,ry:-.3,rz:-.15,mrz:.5,pa:.1,pb:-.1}),K(1,{})],
 butterflyInspect2:[K(0,{}),K(.14,{x:.21,y:-.18,z:-.57,rx:.02,ry:-.35,rz:.25,mrz:.3}),K(.28,{x:.11,y:-.04,z:-.45,rx:-.5,ry:.3,rz:1.05,mrz:1.5,pa:PI,pb:-PI}),K(.43,{x:.07,y:-.01,z:-.41,rx:-.25,ry:.5,rz:.85,mrz:3.2,pa:PI*.35,pb:-PI*.35}),K(.58,{x:.12,y:-.08,z:-.47,rx:-.15,ry:-.2,rz:.4,mrz:4.8,pa:PI,pb:-PI}),K(.76,{x:.22,y:-.18,z:-.57,rx:.0,ry:-.45,rz:.05,mrz:6.0,pa:.2,pb:-.2}),K(1,{})],
 butterflyInspect3:[K(0,{}),K(.12,{x:.18,y:-.16,z:-.55,rx:-.1,ry:-.45,rz:.25,mrz:.3}),K(.24,{x:.07,y:-.02,z:-.43,rx:-.48,ry:.18,rz:1.0,mrz:1.4,pa:PI*.85,pb:-PI*.85}),K(.38,{x:.04,y:.02,z:-.40,rx:-.35,ry:.55,rz:.8,mrz:3.1,pa:PI*.25,pb:-PI*.25}),K(.52,{x:.08,y:-.01,z:-.43,rx:-.3,ry:-.2,rz:.55,mrz:4.6,pa:PI,pb:-PI}),K(.67,{x:.13,y:-.08,z:-.49,rx:-.12,ry:-.5,rz:.18,mrz:6.1,pa:PI*.4,pb:-PI*.4}),K(.84,{x:.26,y:-.22,z:-.63,rx:.04,ry:-.3,rz:-.15,mrz:.55,pa:.1,pb:-.1}),K(1,{})],
 butterflySlash:[K(0,{}),K(.14,{x:.21,y:-.30,z:-.56,rx:.5,ry:-.4,rz:-1.0,mrz:-.4,pa:.08,pb:-.08}),K(.35,{x:.48,y:-.11,z:-.42,rx:-.32,ry:.3,rz:.88,mrz:.7,pa:.04,pb:-.04}),K(.63,{x:.34,y:-.22,z:-.61,rx:.06,ry:-.18,rz:-.42,mrz:.18,pa:.02,pb:-.02}),K(1,{})],
 butterflyStab:[K(0,{}),K(.16,{x:.24,y:-.21,z:-.54,rx:.2,ry:-.2,rz:.12,mrz:.18,pa:.08,pb:-.08}),K(.4,{x:.23,y:.02,z:-.28,rx:-.95,ry:.08,rz:.12,mrz:.55,pa:.02,pb:-.02}),K(.69,{x:.29,y:-.17,z:-.57,rx:-.05,ry:-.2,rz:-.16,mrz:.16,pa:.02,pb:-.02}),K(1,{})],
};

const DRAW_DURATION={karambit:.92,tanto:.78,tactical:1.08,butterfly:1.05};
const INSPECT_DURATION={karambit:2.5,tanto:2.35,tactical:2.55,butterfly:2.8};
export function drawDuration(type){return DRAW_DURATION[type]||.85}
export function inspectDuration(type){return INSPECT_DURATION[type]||2.2}
export function selectDraw(type,count=0){
 if(type==='karambit')return count%2?'talonDraw':'karambitDraw';
 if(type==='tanto')return 'huntsmanDraw';
 if(type==='butterfly')return count%2?'butterflyDraw2':'butterflyDraw1';
 const cycle=['kukriDraw','kukriDraw','kukriDraw','kukriDraw','kukriRareDraw','kukriDraw','kukriDraw','kukriDraw','kukriDraw','survivalRareDraw'];return cycle[count%cycle.length];
}
export function selectInspect(type,count=0){
 if(type==='karambit')return ['karambitInspect','talonInspect','talonRareInspect'][count%3];
 if(type==='tanto')return ['paracordInspect1','paracordInspect2'][count%2];
 if(type==='tactical')return ['falchionInspect','falchionRareInspect'][count%2];
 return ['butterflyInspect1','butterflyInspect2','butterflyInspect3'][count%3];
}
export function selectAttack(type,count=0){
 if(type==='karambit')return ['karambitSlash','talonSlash','karambitStab','talonStab'][count%4];
 if(type==='tanto')return ['paracordSlash','paracordStab'][count%2];
 if(type==='tactical')return ['falchionSlash','falchionStab'][count%2];
 return ['butterflySlash','butterflyStab'][count%2];
}
export function animateKnife(knife,name,t,reduced=false){apply(knife,sample(SEQ[name]||idle,t),reduced)}
export function resetKnifePose(knife){apply(knife,BASE,false)}
