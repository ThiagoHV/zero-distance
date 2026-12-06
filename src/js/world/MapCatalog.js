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
  skybreak:m("skybreak","01","SKYBREAK","CÂNION INDUSTRIAL","Verticalidade, pontes quebradas e rotas de grapple sobre o vazio.",["VERTICAL","VOID","GRAPPLE"],{source:"ZERO DISTANCE",preview:{pos:[36,18,38],look:[0,7,0]}}),
  breakwater:m("breakwater","02","COMPOUND","OPENFIRE / COMPOUND","Cena gerada pelo Compound original do OpenFire, em escala 1:1. Crates e pickups incompatíveis foram removidos; os 8 jump pads são a única camada adicional.",["OPENFIRE ORIGINAL","8 JUMP PADS","1:1"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0xb3bdcc,skyTop:0x526b99,skyBottom:0xb3bdcc,sun:0xffffff,sunIntensity:1.1,hemiSky:0x99a6bf,hemiGround:0x2e2e33,hemiIntensity:1.25,fogNear:35,fogFar:600,tone:"agx",preview:{pos:[38,17,39],look:[0,2,0]}}),
  facility:m("facility","03","FACILITY","OPENFIRE / FACILITY","Cena exportada diretamente do Facility original do OpenFire, com os três setores e corredores na geometria original.",["OPENFIRE ORIGINAL","CORRIDORS","1:1"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0x9da8ad,skyTop:0x405970,skyBottom:0xb7b3a8,sun:0xffe4c1,sunIntensity:1.3,tone:"agx",preview:{pos:[43,16,34],look:[0,1.5,0]}}),
  highlands:m("highlands","04","HIGHLANDS","OPENFIRE / HIGHLANDS","Cena exportada diretamente do Highlands original: zigurate em três níveis, rampas e plataformas elevadas.",["OPENFIRE ORIGINAL","VERTICAL","1:1"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0xb1b7ac,skyTop:0x58758c,skyBottom:0xd3c6a7,sun:0xffdfa2,sunIntensity:1.4,tone:"agx",preview:{pos:[38,21,39],look:[0,3,0]}}),
  warehouse:m("warehouse","05","WAREHOUSE","OPENFIRE / WAREHOUSE","Cena exportada diretamente do Warehouse original, com pilares e corredores preservados.",["OPENFIRE ORIGINAL","AISLES","1:1"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0x9ca4a8,skyTop:0x354b5f,skyBottom:0xb6ada0,sun:0xffd7ac,sunIntensity:1.25,tone:"agx",preview:{pos:[32,13,31],look:[0,1.5,0]}}),
  ruins:m("ruins","06","ARENA","OPENFIRE / RUINS","O antigo Ruins agora é a Arena principal: plataforma central, rampas corrigidas, coberturas e sightlines do mapa original.",["OPENFIRE ORIGINAL","SIGHTLINES","1:1"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0xc0b9a6,skyTop:0x607c98,skyBottom:0xe1c9a7,sun:0xffd287,sunIntensity:1.55,tone:"agx",preview:{pos:[36,15,37],look:[0,1.5,0]}}),
  wasteland:m("wasteland","07","WASTELAND","OPENFIRE / WASTELAND","Cena massiva 440×440 gerada pelo Wasteland original do OpenFire, mantendo compounds, rochas, veículos e escala.",["OPENFIRE ORIGINAL","MASSIVE","1:1"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0xb0a18c,skyTop:0x596c80,skyBottom:0xc8b18d,sun:0xffd39a,sunIntensity:1.45,tone:"agx",fogNear:90,fogFar:520,preview:{pos:[125,58,125],look:[0,2,0]}}),
  meridian:m("meridian","08","MERIDIAN STATION","IONFALL / MERIDIAN","Cena oficial Meridian Station da release IONFALL 0.9.7, exportada diretamente para o jogo.",["IONFALL ORIGINAL","BRIDGES","1:1"],{source:"IONFALL 0.9.7 · MIT",fog:0x405978,fogDensity:.0022,skyTop:0x030812,skyBottom:0x101d38,sun:0xfff5e6,sunIntensity:1.25,embeddedSun:false,hemiSky:0x4d5c7a,hemiGround:0x1b2230,hemiIntensity:1.05,tone:"agx",exposure:1.12,spaceSky:{space:0x030408,nebula:0x1a2e59,planet:0x1f4d80,rim:0x73ccff,stars:.004},preview:{pos:[31,17,31],look:[0,3,0]}}),
  spire:m("spire","09","HALCYON SPIRE","IONFALL / HALCYON","Cena oficial Halcyon Spire da release IONFALL 0.9.7, com a malha e materiais originais.",["IONFALL ORIGINAL","MULTILEVEL","1:1"],{source:"IONFALL 0.9.7 · MIT",fog:0x405475,fogDensity:.0027,skyTop:0x030812,skyBottom:0x11213d,sun:0xfff2e0,sunIntensity:1.35,embeddedSun:false,hemiSky:0x525e7a,hemiGround:0x191d29,hemiIntensity:1.35,tone:"agx",exposure:1.18,spaceSky:{space:0x030408,nebula:0x1a2e59,planet:0x1f4d80,rim:0x73ccff,stars:.004},preview:{pos:[45,25,41],look:[0,5,0]}}),
  foundry:m("foundry","10","VESPER FOUNDRY","IONFALL / VESPER","Cena oficial Vesper Foundry da release IONFALL 0.9.7, preservando crucible, catwalks, bays, luzes e materiais.",["IONFALL ORIGINAL","CATWALKS","1:1"],{source:"IONFALL 0.9.7 · MIT",fog:0x734d3d,fogDensity:.003,skyTop:0x080303,skyBottom:0x522019,sun:0xffd6ad,sunIntensity:1.45,embeddedSun:false,hemiSky:0x666166,hemiGround:0x241a1b,hemiIntensity:1.35,tone:"agx",exposure:1.15,spaceSky:{space:0x080303,nebula:0x521a0f,planet:0x802e14,rim:0xff8c40,stars:.004},preview:{pos:[35,18,31],look:[0,3,0]}}),
  outpost:m("outpost","11","OUTPOST","OPENFIRE / OUTPOST","Outpost original do OpenFire, com prédios, mesas elevadas e rampas corrigidas; props incompatíveis foram removidos.",["OPENFIRE ORIGINAL","LARGE","1:1"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0xb1aa9b,skyTop:0x526b7f,skyBottom:0xd4c2a5,sun:0xffd7a0,sunIntensity:1.4,hemiIntensity:1.3,fogNear:55,fogFar:260,tone:"agx",preview:{pos:[78,34,77],look:[0,2,0]}}),
  badlands:m("badlands","12","BADLANDS","OPENFIRE / BADLANDS","Badlands original do OpenFire, sem o forte central inacessível, com rampas corrigidas e sem props quebrados.",["OPENFIRE ORIGINAL","OPEN","1:1"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0xb9aa91,skyTop:0x657485,skyBottom:0xd7b98f,sun:0xffcf8d,sunIntensity:1.45,hemiIntensity:1.3,fogNear:60,fogFar:280,tone:"agx",preview:{pos:[84,38,84],look:[0,2,0]}}),
});
export const MAP_IDS=Object.freeze(Object.keys(MAPS));
export const MAP_VOTE_MODES=Object.freeze(["casual","deathmatch","duel","competitive"]);
export const BOT_VOTER_NAMES=Object.freeze(["KITE","VANTA","ECHO","FLINT","NOVA","ROOK","SABLE","AXIS","IRIS","GHOST","EMBER","ORBIT","JOLT","VALE","RIFT","DUNE","FABLE","ONYX","TRACE","LUMEN"]);
const LEGACY_MAP_ALIASES=Object.freeze({arena:"ruins",resoforge:"outpost",simantiras:"badlands"});
export const resolveMapId=value=>Object.hasOwn(MAPS,value)?value:(LEGACY_MAP_ALIASES[value]||"skybreak");
export const usesMapVote=mode=>MAP_VOTE_MODES.includes(mode);
export const mapList=()=>Object.values(MAPS);
