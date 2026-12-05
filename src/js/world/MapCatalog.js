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
  arena:m("arena","03","ARENA","OPENFIRE / ARENA","Cena exportada diretamente do Arena original do OpenFire: plataforma central, rampas, coberturas e proporções originais.",["OPENFIRE ORIGINAL","COMPACT","1:1"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0xb6bdc5,skyTop:0x526b83,skyBottom:0xcac4b4,sun:0xfff1db,sunIntensity:1.35,tone:"agx",preview:{pos:[31,14,31],look:[0,1,0]}}),
  facility:m("facility","04","FACILITY","OPENFIRE / FACILITY","Cena exportada diretamente do Facility original do OpenFire, com os três setores e corredores na geometria original.",["OPENFIRE ORIGINAL","CORRIDORS","1:1"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0x9da8ad,skyTop:0x405970,skyBottom:0xb7b3a8,sun:0xffe4c1,sunIntensity:1.3,tone:"agx",preview:{pos:[43,16,34],look:[0,1.5,0]}}),
  highlands:m("highlands","05","HIGHLANDS","OPENFIRE / HIGHLANDS","Cena exportada diretamente do Highlands original: zigurate em três níveis, rampas e plataformas elevadas.",["OPENFIRE ORIGINAL","VERTICAL","1:1"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0xb1b7ac,skyTop:0x58758c,skyBottom:0xd3c6a7,sun:0xffdfa2,sunIntensity:1.4,tone:"agx",preview:{pos:[38,21,39],look:[0,3,0]}}),
  warehouse:m("warehouse","06","WAREHOUSE","OPENFIRE / WAREHOUSE","Cena exportada diretamente do Warehouse original, com pilares e corredores preservados.",["OPENFIRE ORIGINAL","AISLES","1:1"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0x9ca4a8,skyTop:0x354b5f,skyBottom:0xb6ada0,sun:0xffd7ac,sunIntensity:1.25,tone:"agx",preview:{pos:[32,13,31],look:[0,1.5,0]}}),
  ruins:m("ruins","07","RUINS","OPENFIRE / RUINS","Cena exportada diretamente do Ruins original: plataforma central, rampas opostas e paredes quebradas sem remodelagem.",["OPENFIRE ORIGINAL","SIGHTLINES","1:1"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0xc0b9a6,skyTop:0x607c98,skyBottom:0xe1c9a7,sun:0xffd287,sunIntensity:1.55,tone:"agx",preview:{pos:[36,15,37],look:[0,1.5,0]}}),
  wasteland:m("wasteland","08","WASTELAND","OPENFIRE / WASTELAND","Cena massiva 440×440 gerada pelo Wasteland original do OpenFire, mantendo compounds, rochas, veículos e escala.",["OPENFIRE ORIGINAL","MASSIVE","1:1"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0xb0a18c,skyTop:0x596c80,skyBottom:0xc8b18d,sun:0xffd39a,sunIntensity:1.45,tone:"agx",fogNear:90,fogFar:520,preview:{pos:[235,105,225],look:[0,3,0]}}),
  meridian:m("meridian","09","MERIDIAN STATION","IONFALL / MERIDIAN","Cena oficial Meridian Station da release IONFALL 0.9.7, exportada diretamente para o jogo.",["IONFALL ORIGINAL","BRIDGES","1:1"],{source:"IONFALL 0.9.7 · MIT",fog:0x405978,fogDensity:.003,skyTop:0x030812,skyBottom:0x101d38,sun:0xfff5e6,sunIntensity:1.25,embeddedSun:true,hemiSky:0x4d5c7a,hemiGround:0x1b2230,hemiIntensity:.35,tone:"agx",spaceSky:{space:0x030408,nebula:0x1a2e59,planet:0x1f4d80,rim:0x73ccff,stars:.004},preview:{pos:[31,17,31],look:[0,3,0]}}),
  spire:m("spire","10","HALCYON SPIRE","IONFALL / HALCYON","Cena oficial Halcyon Spire da release IONFALL 0.9.7, com a malha e materiais originais.",["IONFALL ORIGINAL","MULTILEVEL","1:1"],{source:"IONFALL 0.9.7 · MIT",fog:0x405475,fogDensity:.004,skyTop:0x030812,skyBottom:0x11213d,sun:0xfff2e0,sunIntensity:1.3,embeddedSun:true,hemiSky:0x525e7a,hemiGround:0x191d29,hemiIntensity:.9,tone:"agx",spaceSky:{space:0x030408,nebula:0x1a2e59,planet:0x1f4d80,rim:0x73ccff,stars:.004},preview:{pos:[45,25,41],look:[0,5,0]}}),
  foundry:m("foundry","11","VESPER FOUNDRY","IONFALL / VESPER","Cena oficial Vesper Foundry da release IONFALL 0.9.7, preservando crucible, catwalks, bays, luzes e materiais.",["IONFALL ORIGINAL","CATWALKS","1:1"],{source:"IONFALL 0.9.7 · MIT",fog:0x734d3d,fogDensity:.005,skyTop:0x080303,skyBottom:0x522019,sun:0xffd6ad,sunIntensity:1.45,embeddedSun:true,hemiSky:0x666166,hemiGround:0x241a1b,hemiIntensity:1,tone:"agx",spaceSky:{space:0x080303,nebula:0x521a0f,planet:0x802e14,rim:0xff8c40,stars:.004},preview:{pos:[35,18,31],look:[0,3,0]}}),
  resoforge:m("resoforge","12","RESOFORGE TDM","SKETCHFAB / RESOFORGE","Modelo LOWPOLY | FPS | TDM | GAME | MAP original de ResoForge, usado diretamente sem remodelagem.",["ORIGINAL MODEL","CC BY 4.0","LOW-POLY"],{source:"ResoForge · Sketchfab · CC BY 4.0",fog:0xa8b8c0,skyTop:0x47647b,skyBottom:0xd8d1bf,sun:0xffe0b8,sunIntensity:1.5,hemiIntensity:1.4,fogNear:18,fogFar:130,preview:{pos:[12,8,15],look:[0,1.5,0]}}),
  simantiras:m("simantiras","13","LOW-POLY FPS MAP","SKETCHFAB / KONSTANTINOS","Modelo low-poly Fps Map original de Konstantinos.Simantiras, usado diretamente sem remodelagem.",["ORIGINAL MODEL","CC BY 4.0","MULTIPLAYER"],{source:"Konstantinos.Simantiras · Sketchfab · CC BY 4.0",fog:0xa8b4b8,skyTop:0x4d6877,skyBottom:0xd8cbb6,sun:0xffddb3,sunIntensity:1.45,hemiIntensity:1.35,fogNear:55,fogFar:420,preview:{pos:[110,80,115],look:[0,10,0]}}),
});
export const MAP_IDS=Object.freeze(Object.keys(MAPS));
export const MAP_VOTE_MODES=Object.freeze(["casual","deathmatch","duel","competitive"]);
export const BOT_VOTER_NAMES=Object.freeze(["KITE","VANTA","ECHO","FLINT","NOVA","ROOK","SABLE","AXIS","IRIS","GHOST","EMBER","ORBIT","JOLT","VALE","RIFT","DUNE","FABLE","ONYX","TRACE","LUMEN"]);
const LEGACY_MAP_ALIASES=Object.freeze({outpost:"resoforge",badlands:"simantiras"});
export const resolveMapId=value=>Object.hasOwn(MAPS,value)?value:(LEGACY_MAP_ALIASES[value]||"skybreak");
export const usesMapVote=mode=>MAP_VOTE_MODES.includes(mode);
export const mapList=()=>Object.values(MAPS);
