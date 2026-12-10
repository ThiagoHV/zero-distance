const m=(id,index,name,subtitle,description,tags,theme={})=>Object.freeze({
  id,index,name,subtitle,description,tags,
  source:theme.source||"ZERO DISTANCE",
  fog:theme.fog??0xa2b8b8,
  fogDensity:theme.fogDensity,
  skyTop:theme.skyTop??0x1c3d5e,
  skyBottom:theme.skyBottom??0xc9c2ab,
  sun:theme.sun??0xffd8a5,
  sunIntensity:theme.sunIntensity??2.1,
  embeddedSun:!!theme.embeddedSun,
  hemiSky:theme.hemiSky??0xd9ecff,
  hemiGround:theme.hemiGround??0x293645,
  hemiIntensity:theme.hemiIntensity??1.75,
  fogNear:theme.fogNear,
  fogFar:theme.fogFar,
  tone:theme.tone||"agx",
  exposure:theme.exposure??1.04,
  spaceSky:theme.spaceSky||null,
  preview:theme.preview||{pos:[24,11,28],look:[0,4,0]},
});
export const MAPS=Object.freeze({
  skybreak:m("skybreak","01","SKYBREAK","CIDADELA AEROESPACIAL","Plataformas suspensas em liga de titânio, pontes quebradas e rotas aéreas de grapple sobre o abismo.",["VERTICAL","AEROESPACIAL","GRAPPLE"],{source:"ZERO DISTANCE",fog:0x8faeb3,skyTop:0x143854,skyBottom:0xc4d4cf,sun:0xffe0b2,sunIntensity:2.0,hemiSky:0xcceeff,hemiGround:0x243640,hemiIntensity:1.65,tone:"agx",exposure:1.05,preview:{pos:[36,18,38],look:[0,7,0]}}),
  breakwater:m("breakwater","02","COMPOUND","BASE ÁRTICA BLACK-OPS","Complexo tático blindado sob clima alpino, com telhados interligados e 8 plataformas de salto rápido.",["BASE ÁRTICA","8 JUMP PADS","TÁTICO"],{source:"TACTICAL ARENA",fog:0xa9bdd1,skyTop:0x24466e,skyBottom:0xc2d5e8,sun:0xf2f8ff,sunIntensity:1.35,hemiSky:0xa8c4e0,hemiGround:0x27323d,hemiIntensity:1.35,fogNear:40,fogFar:580,tone:"agx",exposure:1.06,preview:{pos:[38,17,39],look:[0,2,0]}}),
  facility:m("facility","03","FACILITY","COMPLEXO BIO-TECH","Laboratório subterrâneo de alta segurança dividido em três setores com corredores limpos e contenção.",["BIO-TECH","CORREDORES","CLOSE-MID"],{source:"TACTICAL ARENA",fog:0x85a3a0,skyTop:0x1b3d42,skyBottom:0xa7c2bd,sun:0xe6fff7,sunIntensity:1.35,hemiSky:0xa8e6d8,hemiGround:0x203033,hemiIntensity:1.4,tone:"agx",exposure:1.06,preview:{pos:[43,16,34],look:[0,1.5,0]}}),
  highlands:m("highlands","04","HIGHLANDS","TEMPLO SOLAR DE ARENITO","Zigurate monumental esculpido em pedra dourada e obsidiana, com três níveis verticais de domínio.",["TEMPLO SOLAR","VERTICAL","ZIGURATE"],{source:"TACTICAL ARENA",fog:0xc4ad85,skyTop:0x365475,skyBottom:0xe6c893,sun:0xffd488,sunIntensity:1.55,hemiSky:0xffe4b5,hemiGround:0x3d3020,hemiIntensity:1.35,tone:"agx",exposure:1.06,preview:{pos:[38,21,39],look:[0,3,0]}}),
  warehouse:m("warehouse","05","WAREHOUSE","DOCA PORTUÁRIA INDUSTRIAL","Galpão logístico com contêineres metálicos canelados, corredores de aço e luz de crepúsculo portuário.",["INDUSTRIAL","CONTÊINERES","FLANCOS"],{source:"TACTICAL ARENA",fog:0x7d8896,skyTop:0x1e2c3d,skyBottom:0x9ea5ad,sun:0xffbe85,sunIntensity:1.35,hemiSky:0x9db0c4,hemiGround:0x262930,hemiIntensity:1.35,tone:"agx",exposure:1.08,preview:{pos:[32,13,31],look:[0,1.5,0]}}),
  ruins:m("ruins","06","ARENA PVP","COLISEU DE MÁRMORE & BASALTO","Pátio simétrico revestido em mármore escuro com veios dourados e muralhas clássicas de travertino.",["COLISEU","DUELOS","SIMÉTRICO"],{source:"TACTICAL ARENA",fog:0xbdae98,skyTop:0x3a5270,skyBottom:0xe3c39a,sun:0xffce85,sunIntensity:1.55,hemiSky:0xf5dec0,hemiGround:0x2e2a28,hemiIntensity:1.35,tone:"agx",exposure:1.06,preview:{pos:[36,15,37],look:[0,1.5,0]}}),
  wasteland:m("wasteland","07","WASTELAND","DESERTO DE FERRO"," Território massivo 440×440 de areia compactada, fortalezas de aço oxidado e formações rochosas.",["DESERTO","MASSIVO","LONGO ALCANCE"],{source:"TACTICAL ARENA",fog:0xc29e7c,skyTop:0x475e78,skyBottom:0xdba97b,sun:0xffcc88,sunIntensity:1.5,hemiSky:0xf2d2b1,hemiGround:0x422d1f,hemiIntensity:1.35,tone:"agx",fogNear:95,fogFar:520,exposure:1.05,preview:{pos:[125,58,125],look:[0,2,0]}}),
  meridian:m("meridian","08","MERIDIAN STATION","ESTAÇÃO ORBITAL DEEP-SPACE","Plataforma espacial em órbita profunda com passarelas suspensas e cúpula estelar.",["ORBITAL","PONTES","SCI-FI"],{source:"IONFALL SCI-FI",fog:0x405978,fogDensity:.0016,skyTop:0x030812,skyBottom:0x101d38,sun:0xfff5e6,sunIntensity:1.65,embeddedSun:false,hemiSky:0x7c92bd,hemiGround:0x2e394e,hemiIntensity:1.75,tone:"agx",exposure:1.25,spaceSky:{space:0x030408,nebula:0x1a2e59,planet:0x1f4d80,rim:0x73ccff,stars:.004},preview:{pos:[31,17,31],look:[0,3,0]}}),
  spire:m("spire","09","HALCYON SPIRE","TORRE CIBERNÉTICA NEON-NOIR"," Complexo vertical sci-fi em aço safira sob nebulosa azul, com múltiplos andares e antenas.",["NEON-NOIR","MULTINÍVEL","SCI-FI"],{source:"IONFALL SCI-FI",fog:0x405475,fogDensity:.0017,skyTop:0x030812,skyBottom:0x11213d,sun:0xfff2e0,sunIntensity:1.85,embeddedSun:false,hemiSky:0x8fa0c7,hemiGround:0x343f57,hemiIntensity:2.2,tone:"agx",exposure:1.36,spaceSky:{space:0x030408,nebula:0x1a2e59,planet:0x1f4d80,rim:0x73ccff,stars:.004},preview:{pos:[45,25,41],look:[0,5,0]}}),
  foundry:m("foundry","10","VESPER FOUNDRY","FORJA VULCÂNICA ORBITAL","Fundição pesada iluminada por calor de magma, passarelas industriais e baias metálicas.",["VULCÂNICO","PASSARELAS","SCI-FI"],{source:"IONFALL SCI-FI",fog:0x734d3d,fogDensity:.0020,skyTop:0x080303,skyBottom:0x522019,sun:0xffd6ad,sunIntensity:1.9,embeddedSun:false,hemiSky:0xa38e86,hemiGround:0x4a302a,hemiIntensity:2.1,tone:"agx",exposure:1.34,spaceSky:{space:0x080303,nebula:0x521a0f,planet:0x802e14,rim:0xff8c40,stars:.004},preview:{pos:[35,18,31],look:[0,3,0]}}),
  outpost:m("outpost","11","OUTPOST","FRONTEIRA MILITAR","Guarnição avançada com bunkers de concreto armado, torres de vigia e linhas longas de tiro.",["MILITAR","BUNKERS","AMPLO"],{source:"TACTICAL ARENA",fog:0xb0ae99,skyTop:0x3e596e,skyBottom:0xd1c7a9,sun:0xffe0ad,sunIntensity:1.45,hemiSky:0xdbe3cc,hemiGround:0x35382c,hemiIntensity:1.35,fogNear:55,fogFar:280,tone:"agx",exposure:1.05,preview:{pos:[78,34,77],look:[0,2,0]}}),
  badlands:m("badlands","12","BADLANDS","CÂNION VERMELHO","Mesas sedimentares de arenito vermelho sob pôr do sol intenso, perfeitas para duelos de sniper.",["CÂNION","ARENITO","PÔR DO SOL"],{source:"TACTICAL ARENA",fog:0xc48b6e,skyTop:0x454f6b,skyBottom:0xe0966e,sun:0xffb978,sunIntensity:1.55,hemiSky:0xffcba8,hemiGround:0x47271c,hemiIntensity:1.35,fogNear:60,fogFar:290,tone:"agx",exposure:1.06,preview:{pos:[84,38,84],look:[0,2,0]}}),
  surf_nebula:m("surf_nebula","13","SURF NEBULA","16 FASES MULTI-BIOMA","16 mundos temáticos com teleportes e múltiplas rotas — azulejo, templo egípcio, gelo, sakura, lava e mais!",["SURF","16 FASES","2 ROTAS"],{source:"SURF & FLOW",fog:0x132645,fogDensity:0.0011,skyTop:0x04091a,skyBottom:0x1a3b6e,sun:0x9ee8ff,sunIntensity:1.8,hemiSky:0x7fd4ff,hemiGround:0x16243b,hemiIntensity:1.9,tone:"agx",exposure:1.25,spaceSky:{space:0x030510,nebula:0x1a3670,planet:0x2364a8,rim:0x64d8ff,stars:.005},preview:{pos:[36,30,-30],look:[0,12,40]}}),
  bhop_hyperion:m("bhop_hyperion","14","BHOP HYPERION","16 FASES MULTI-BIOMA","16 salas e cenários distintos com teleportes, rotas rápidas ou relax e loop infinito!",["BHOP","16 FASES","2 ROTAS"],{source:"SURF & FLOW",fog:0x2a2442,fogDensity:0.0011,skyTop:0x100c24,skyBottom:0x453573,sun:0xffdf94,sunIntensity:1.85,hemiSky:0xb8a8ff,hemiGround:0x241d38,hemiIntensity:1.85,tone:"agx",exposure:1.22,spaceSky:{space:0x090617,nebula:0x342166,planet:0x543899,rim:0xffd166,stars:.004},preview:{pos:[32,24,-28],look:[0,12,40]}}),
  surf_mesa_chill:m("surf_mesa_chill","15","SURF MESA CHILL","DESCIDA ABERTA CONTÍNUA","Mega descida ao ar livre estilo cânion com 2 rotas paralelas, arcos de pedra e loop infinito para relaxar.",["SURF","ABERTO","2 ROTAS"],{source:"SURF & FLOW",fog:0xc48b6e,skyTop:0x3b4d70,skyBottom:0xe69c6e,sun:0xffc278,sunIntensity:1.75,hemiSky:0xffd8b5,hemiGround:0x47281d,hemiIntensity:1.5,fogNear:80,fogFar:340,tone:"agx",exposure:1.12,preview:{pos:[46,98,-15],look:[0,70,80]}}),
  bhop_forest_chill:m("bhop_forest_chill","16","BHOP WOODLAND","VALE DE MADEIRA E TÚNEIS","Vale aberto ensolarado com pontes de madeira sobre rio cristalino, túneis de pedra e rotas bifurcadas.",["BHOP","VALE","RELAX"],{source:"SURF & FLOW",fog:0xa8d4c8,skyTop:0x2b6ba3,skyBottom:0xcfe8d5,sun:0xfff0be,sunIntensity:1.8,hemiSky:0xdbf0ff,hemiGround:0x2e4a32,hemiIntensity:1.55,fogNear:75,fogFar:340,tone:"agx",exposure:1.1,preview:{pos:[32,26,-16],look:[0,12,70]}}),
});
export const MAP_IDS=Object.freeze(Object.keys(MAPS));
export const MAP_VOTE_MODES=Object.freeze(["casual","deathmatch","duel","competitive"]);
export const BOT_VOTER_NAMES=Object.freeze(["KITE","VANTA","ECHO","FLINT","NOVA","ROOK","SABLE","AXIS","IRIS","GHOST","EMBER","ORBIT","JOLT","VALE","RIFT","DUNE","FABLE","ONYX","TRACE","LUMEN"]);
const LEGACY_MAP_ALIASES=Object.freeze({});
export const resolveMapId=value=>Object.hasOwn(MAPS,value)?value:(LEGACY_MAP_ALIASES[value]||"skybreak");
export const usesMapVote=mode=>MAP_VOTE_MODES.includes(mode);
export const mapList=()=>Object.values(MAPS);
