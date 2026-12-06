const m=(id,index,name,subtitle,description,tags,theme={})=>Object.freeze({
  id,index,name,subtitle,description,tags,
  source:theme.source||"ZERO DISTANCE",
  fog:theme.fog??0xa2b8b8,
  fogDensity:theme.fogDensity,
  skyTop:theme.skyTop??0x294e78,
  skyBottom:theme.skyBottom??0xd3c9ae,
  sun:theme.sun??0xffd8a5,
  sunIntensity:theme.sunIntensity??2.2,
  embeddedSun:!!theme.embeddedSun,
  hemiSky:theme.hemiSky??0xd9ecff,
  hemiGround:theme.hemiGround??0x293645,
  hemiIntensity:theme.hemiIntensity??1.8,
  fogNear:theme.fogNear,
  fogFar:theme.fogFar,
  tone:theme.tone||"none",
  exposure:theme.exposure??1,
  spaceSky:theme.spaceSky||null,
  preview:theme.preview||{pos:[24,11,28],look:[0,4,0]},
});
export const MAPS=Object.freeze({
  skybreak:m("skybreak","01","SKYBREAK","CÃ‚NION INDUSTRIAL","Verticalidade, pontes quebradas e rotas de grapple sobre o vazio.",["VERTICAL","VOID","GRAPPLE"],{source:"ZERO DISTANCE",preview:{pos:[36,18,38],look:[0,7,0]}}),
  breakwater:m("breakwater","02","COMPOUND","OPENFIRE / COMPOUND","Cena gerada pelo Compound original do OpenFire, em escala 1:1. Crates e pickups incompatÃ­veis foram removidos; os 8 jump pads sÃ£o a Ãºnica camada adicional.",["OPENFIRE ORIGINAL","8 JUMP PADS","1:1"],{source:"OPENFIRE Â· MIT / KENNEY CC0",fog:0xb3bdcc,skyTop:0x526b99,skyBottom:0xb3bdcc,sun:0xffffff,sunIntensity:1.1,hemiSky:0x99a6bf,hemiGround:0x2e2e33,hemiIntensity:1.25,fogNear:35,fogFar:600,tone:"agx",preview:{pos:[38,17,39],look:[0,2,0]}}),
  facility:m("facil¶»§q«^