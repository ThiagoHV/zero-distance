const A = "../../../assets/knives/v3/audio/";
const audio = (file) => new URL(A + file, import.meta.url).href;
const AUDIO = Object.freeze({
  deploy: audio("knife-deploy.ogg"), swing1: audio("knife-swing1.ogg"),
  swing2: audio("knife-swing2.ogg"), hit: audio("knife-hit.ogg"),
  stab: audio("knife-stab.ogg"), wall: audio("knife-wall.ogg"),
  butterflyDraw: audio("butterfly-draw.ogg"),
  butterflyLook1A: audio("butterfly-look1-a.ogg"), butterflyLook1B: audio("butterfly-look1-b.ogg"),
  butterflyLook2A: audio("butterfly-look2-a.ogg"), butterflyLook2B: audio("butterfly-look2-b.ogg"),
  butterflyLook3A: audio("butterfly-look3-a.ogg"), butterflyLook3B: audio("butterfly-look3-b.ogg"),
});
const DRAWS = Object.freeze({
  karambit: ["draw_karambit","draw_karambit","draw_talon"],
  butterfly: ["draw_butterfly","draw2_butterfly"],
  tanto: ["draw_tactical"],
  tactical: ["draw_kukri","draw_kukri","draw2_kukri","draw2_canis"],
});
const INSPECTS = Object.freeze({
  karambit: ["lookat01_karambit","lookat01_talon","lookat02_talon"],
  butterfly: ["lookat01_butterfly","lookat02_butterfly","lookat03_butterfly"],
  tanto: ["lookat01_cord","lookat02_cord"],
  tactical: ["lookat01_falchion","lookat02_falchion"],
});
const ATTACKS = Object.freeze({
  karambit: ["light_miss1_karambit","light_miss2_karambit","heavy_miss1_karambit","light_miss1_talon","light_miss2_talon"],
  butterfly: ["light_miss1_butterfly","light_miss2_butterfly","heavy_miss1_butterfly"],
  tanto: ["light_miss1_cord","light_miss2_cord","heavy_miss1_cord"],
  tactical: ["light_miss1_falchion","light_miss2_falchion","heavy_miss1_falchion"],
});
const NATIVE_DURATION = Object.freeze({
  lookat01_karambit:4.8667, lookat01_talon:4.8667, lookat02_talon:2.7,
  lookat01_butterfly:4.1, lookat02_butterfly:4.5, lookat03_butterfly:4.8667,
  lookat01_cord:6.2, lookat02_cord:4.5,
  lookat01_falchion:5.9667, lookat02_falchion:5.9667,
});
const pick=(table,type,count)=>{const list=table[type]||table.tactical;return list[Math.abs(count||0)%list.length];};
export function drawDuration(){return 1.0;}
export function inspectDuration(type,name){return NATIVE_DURATION[name]||(type==="tanto"?6.2:type==="tactical"?5.9667:4.8667);}
export function attackDuration(_type,name){return name?.includes("_falchion")?1.1333:1.1667;}
export function selectDraw(type,count=0){return pick(DRAWS,type,count);}
export function selectInspect(type,count=0){return pick(INSPECTS,type,count);}
export function selectAttack(type,count=0){return pick(ATTACKS,type,count);}
export function animateKnife(knife,name,t){knife.asset?.sample(name,t);}
export function resetKnifePose(knife){knife.asset?.sampleIdle();}
export function preloadAudio(engine){engine?.preloadSamples?.(Object.values(AUDIO));}
export function onDraw(knife){const e=knife.g?.audio;if(!e)return;e.playSample(knife.type==="butterfly"?AUDIO.butterflyDraw:AUDIO.deploy,knife.type==="butterfly"?.62:.5);}
export function onInspect(knife,name){
  if(knife.type!=="butterfly")return;const e=knife.g?.audio;if(!e)return;
  const pair=name.includes("lookat02")?[AUDIO.butterflyLook2A,AUDIO.butterflyLook2B]:name.includes("lookat03")?[AUDIO.butterflyLook3A,AUDIO.butterflyLook3B]:[AUDIO.butterflyLook1A,AUDIO.butterflyLook1B];
  const duration=inspectDuration(knife.type,name);e.playSample(pair[0],.52,0,.05);e.playSample(pair[1],.42,0,duration*.58);
}
export function onAttack(knife){const url=knife.attackCount%2?AUDIO.swing1:AUDIO.swing2;knife.g?.audio?.playSample?.(url,.46);}
export function onHit(knife){const url=knife.attackName?.includes("heavy")?AUDIO.stab:AUDIO.hit;knife.g?.audio?.playSample?.(url,.66);}
export function onWall(knife){knife.g?.audio?.playSample?.(AUDIO.wall,.46);}

