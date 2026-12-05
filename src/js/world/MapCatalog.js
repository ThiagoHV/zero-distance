const m=(id,index,name,subtitle,description,tags,theme={})=>Object.freeze({
  id,index,name,subtitle,description,tags,
  source:theme.source||"ZERO DISTANCE",
  fog:theme.fog??0xa2b8b8,
  skyTop:theme.skyTop??0x294e78,
  skyBottom:theme.skyBottom??0xd3c9ae,
  sun:theme.sun??0xffd8a5,
  sunIntensity:theme.sunIntensity??2.2,
  hemiSky:theme.hemiSky??0xd9ecff,
  hemiGround:theme.hemiGround??0x293645,
  hemiIntensity:theme.hemiIntensity??1.8,
  fogNear:theme.fogNear,
  fogFar:theme.fogFar,
  tone:theme.tone||"none",
  preview:theme.preview||{pos:[24,11,28],look:[0,4,0]},
});

export const MAPS=Object.freeze({
  skybreak:m("skybreak","01","SKYBREAK","CÂNION INDUSTRIAL","Verticalidade, pontes quebradas e rotas de grapple sobre o vazio.",["VERTICAL","VOID","GRAPPLE"],{source:"ZERO DISTANCE",preview:{pos:[36,18,38],look:[0,7,0]}}),
  breakwater:m("breakwater","02","COMPOUND","OPENFIRE / COMPOUND","Planta 64×64 do Compound: quatro prédios, edifício central, rampa e 8 jump pads, sem props inúteis atrapalhando as rotas.",["ORIGINAL LAYOUT","8 JUMP PADS","ROOFTOPS"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0xb3bdcc,skyTop:0x526b99,skyBottom:0xb3bdcc,sun:0xffffff,sunIntensity:1.1,hemiSky:0x99a6bf,hemiGround:0x2e2e33,hemiIntensity:1.25,fogNear:35,fogFar:600,tone:"agx",preview:{pos:[38,17,39],look:[0,2,0]}}),
  arena:m("arena","03","ARENA","OPENFIRE / ARENA","Arena simétrica 44×44, plataforma central elevada, duas rampas e cobertura distribuída.",["COMPACT","SYMMETRIC","FAST"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0xb6bdc5,skyTop:0x526b83,skyBottom:0xcac4b4,sun:0xfff1db,sunIntensity:1.35,preview:{pos:[31,14,31],look:[0,1,0]}}),
  facility:m("facility","04","FACILITY","OPENFIRE / FACILITY","Complexo linear 70×50 com três setores, divisórias, corredores e zonas de combate conectadas.",["CORRIDORS","3 ZONES","TACTICAL"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0x9da8ad,skyTop:0x405970,skyBottom:0xb7b3a8,sun:0xffe4c1,sunIntensity:1.3,preview:{pos:[43,16,34],look:[0,1.5,0]}}),
  highlands:m("highlands","05","HIGHLANDS","OPENFIRE / HIGHLANDS","Mapa vertical 60×60 com zigurate de três níveis, rampas e plataformas elevadas nos cantos.",["VERTICAL","ZIGGURAT","RAMPS"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0xb1b7ac,skyTop:0x58758c,skyBottom:0xd3c6a7,sun:0xffdfa2,sunIntensity:1.4,preview:{pos:[38,21,39],look:[0,3,0]}}),
  warehouse:m("warehouse","06","WAREHOUSE","OPENFIRE / WAREHOUSE","Arena 50×50 com pilares em padrão checker, corredores estreitos e combate rápido.",["CLOSE RANGE","AISLES","FAST"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0x9ca4a8,skyTop:0x354b5f,skyBottom:0xb6ada0,sun:0xffd7ac,sunIntensity:1.25,preview:{pos:[32,13,31],look:[0,1.5,0]}}),
  ruins:m("ruins","07","RUINS","OPENFIRE / RUINS","Ruínas abertas 56×56, plataforma central elevada, rampas opostas e paredes quebradas.",["OPEN","SIGHTLINES","BROKEN WALLS"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0xc0b9a6,skyTop:0x607c98,skyBottom:0xe1c9a7,sun:0xffd287,sunIntensity:1.55,preview:{pos:[36,15,37],look:[0,1.5,0]}}),
  outpost:m("outpost","08","OUTPOST","OPENFIRE / OUTPOST","Campo 130×130 com quatro edifícios, duas mesas elevadas, veículos e longas linhas de tiro.",["LARGE","VEHICLES","LONG RANGE"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0xb9b29b,skyTop:0x607a91,skyBottom:0xdac69e,sun:0xffd486,sunIntensity:1.5,fogNear:50,fogFar:300,preview:{pos:[77,38,78],look:[0,2,0]}}),
  badlands:m("badlands","09","BADLANDS","OPENFIRE / BADLANDS","Terreno 140×140 com forte central, formações rochosas, veículos e rotas abertas.",["DESERT","FORT","LONG RANGE"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0xc3a57f,skyTop:0x6e7892,skyBottom:0xe5b77d,sun:0xffcb74,sunIntensity:1.6,fogNear:55,fogFar:320,preview:{pos:[84,42,82],look:[0,2,0]}}),
  wasteland:m("wasteland","10","WASTELAND","OPENFIRE / WASTELAND","Mapa massivo 440×440 com forte central, oito compounds, rochas, veículos e linhas de tiro extremas.",["MASSIVE","COMPOUNDS","EXTREME RANGE"],{source:"OPENFIRE · MIT / KENNEY CC0",fog:0xb0a18c,skyTop:0x596c80,skyBottom:0xc8b18d,sun:0xffd39a,sunIntensity:1.45,fogNear:90,fogFar:520,preview:{pos:[235,105,225],look:[0,3,0]}}),
  meridian:m("meridian","11","MERIDIAN STATION","IONFALL / MERIDIAN","Estação orbital 48×40 com decks elevados, duas pontes, núcleo central e rotas simétricas.",["SCI-FI","BRIDGES","SYMMETRIC"],{source:"IONFALL · MIT",fog:0x405978,skyTop:0x07101f,skyBottom:0x182a43,sun:0xfff5e6,sunIntensity:1.25,hemiSky:0x4c5c7a,hemiGround:0x151a24,hemiIntensity:.8,fogNear:45,fogFar:350,tone:"agx",preview:{pos:[31,17,31],look:[0,3,0]}}),
  spire:m("spire","12","HALCYON SPIRE","IONFALL / HALCYON","Plataforma lunar 72×56 com praça elevada, bases, corredores, rooftops e 4 jump pads originais.",["SCI-FI","4 JUMP PADS","MULTILEVEL"],{source:"IONFALL · MIT",fog:0x33445e,skyTop:0x050914,skyBottom:0x19263d,sun:0xf2ecdf,sunIntensity:1.2,hemiSky:0x425370,hemiGround:0x121821,hemiIntensity:.75,fogNear:55,fogFar:390,tone:"agx",preview:{pos:[45,25,41],look:[0,5,0]}}),
  foundry:m("foundry","13","VESPER FOUNDRY","IONFALL / VESPER","Refinaria 56×40 com crucible central, catwalks, loading bays, flank lanes e 4 jump pads originais.",["SCI-FI","CATWALKS","4 JUMP PADS"],{source:"IONFALL · MIT",fog:0x5b3b32,skyTop:0x1b1114,skyBottom:0x5b3327,sun:0xffa467,sunIntensity:1.35,hemiSky:0x563c45,hemiGround:0x1b1518,hemiIntensity:.8,fogNear:40,fogFar:300,tone:"agx",preview:{pos:[35,18,31],look:[0,3,0]}}),
});

export const MAP_IDS=Object.freeze(Object.keys(MAPS));
export const MAP_VOTE_MODES=Object.freeze(["casual","deathmatch","duel","competitive"]);
export const BOT_VOTER_NAMES=Object.freeze(["KITE","VANTA","ECHO","FLINT","NOVA","ROOK","SABLE","AXIS","IRIS","GHOST","EMBER","ORBIT","JOLT","VALE","RIFT","DUNE","FABLE","ONYX","TRACE","LUMEN"]);
export const resolveMapId=value=>Object.hasOwn(MAPS,value)?value:"skybreak";
export const usesMapVote=mode=>MAP_VOTE_MODES.includes(mode);
export const mapList=()=>Object.values(MAPS);
