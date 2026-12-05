export const MAPS = Object.freeze({
  skybreak: Object.freeze({
    id: "skybreak",
    index: "01",
    name: "SKYBREAK",
    subtitle: "CÂNION INDUSTRIAL",
    description: "Verticalidade, pontes quebradas e rotas de grapple sobre o vazio.",
    tags: ["VERTICAL", "VOID", "GRAPPLE"],
    fog: 0xa2b8b8,
    skyTop: 0x294e78,
    skyBottom: 0xd3c9ae,
    sun: 0xffd8a5,
  }),
  breakwater: Object.freeze({
    id: "breakwater",
    index: "02",
    name: "COMPOUND",
    subtitle: "OPENFIRE / COMPOUND",
    description: "Planta original 64×64 do Compound: quatro prédios, edifício central, rampa, crates e 8 jump pads sem alterar a geometria-base.",
    tags: ["ORIGINAL LAYOUT", "8 JUMP PADS", "ROOFTOPS"],
    fog: 0xb3bdcc,
    skyTop: 0x526b99,
    skyBottom: 0xb3bdcc,
    sun: 0xffffff,
    sunIntensity: 1.1,
    hemiSky: 0x99a6bf,
    hemiGround: 0x2e2e33,
    hemiIntensity: 1.25,
    fogNear: 35,
    fogFar: 600,
  }),
});

export const MAP_IDS = Object.freeze(Object.keys(MAPS));
export const MAP_VOTE_MODES = Object.freeze([
  "casual",
  "deathmatch",
  "duel",
  "competitive",
]);

export const BOT_VOTER_NAMES = Object.freeze([
  "KITE",
  "VANTA",
  "ECHO",
  "FLINT",
  "NOVA",
  "ROOK",
  "SABLE",
  "AXIS",
  "IRIS",
  "GHOST",
  "EMBER",
  "ORBIT",
  "JOLT",
  "VALE",
  "RIFT",
  "DUNE",
  "FABLE",
  "ONYX",
  "TRACE",
  "LUMEN",
]);

export const resolveMapId = (value) =>
  Object.hasOwn(MAPS, value) ? value : "skybreak";

export const usesMapVote = (mode) => MAP_VOTE_MODES.includes(mode);
